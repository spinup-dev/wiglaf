"""Checks the actors' own SQLite files. Run: python3 contracts/sqlite/test_agent.py. It needs nothing but Python.

Each check says "ok" and what it proved. Most of them are faults that were really there once.
"""
import pathlib
import sqlite3

HERE = pathlib.Path(__file__).parent
HASH = "a" * 64
DAY = 86_400_000
NOW = 1_800_000_000_000


def fresh(name="agent"):
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript((HERE / f"{name}.sql").read_text(encoding="utf-8"))
    return db


def put(db, table, /, **row):
    marks = ", ".join("?" * len(row))
    db.execute(f"INSERT INTO {table} ({', '.join(row)}) VALUES ({marks})", list(row.values()))


def refused(why, do, /, *args, **kwargs):
    """The database itself must say no. Anything else, a typing mistake in this file included, is a failure."""
    try:
        do(*args, **kwargs)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(why)


def one(db, sql, *args):
    return db.execute(sql, args).fetchone()[0]


def agent():
    db = fresh()
    put(db, "channels", id="main", kind="main", title="Chat", created_at=NOW)
    put(db, "turns", id="t1", channel_id="main", person_id="meera", state="completed", created_at=NOW)
    put(db, "tasks", id="k1", source_channel_id="main", title="Fix the sign-up form", status="working", started_by_kind="person", started_by_id="meera", created_at=NOW, updated_at=NOW)
    return db


def card(db, id, **more):
    row = dict(id=id, asked_by_kind="person", asked_by_id="meera", title="Send this?", yes_label="Send to 3 people", tool="mail.send", tool_version="1",
               args_json="{}", args_hash=HASH, destination="3 people", created_at=NOW, expires_at=NOW + 7 * DAY)
    put(db, "approvals", **{**row, **more})


def message(db, id, text, channel="main", **more):
    put(db, "messages", **{**dict(id=id, channel_id=channel, author_kind="person", author_id="meera", parts_json="[]", plain_text=text, created_at=NOW, updated_at=NOW), **more})


def found(db, words):
    return [r[0] for r in db.execute("SELECT m.id FROM messages_fts f JOIN messages m ON m.n = f.rowid WHERE messages_fts MATCH ? ORDER BY m.id", (words,))]


def check_every_file_opens():
    for file in sorted(HERE.glob("*.sql")):
        db = fresh(file.stem)
        assert one(db, "SELECT version FROM schema_version") == 1, file.name
        refused(f"{file.name}: two versions", put, db, "schema_version", id=2, version=2)
        for (table,) in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall():
            for _, column, _, required, start, _ in db.execute(f"PRAGMA table_info('{table}')").fetchall():
                if column.startswith("privacy"):
                    assert required and start == "'private_no_train'", f"{table}.{column} starts open"
    return "each file makes its tables, has one version, and no privacy column starts open"


def check_computers():
    db = agent()
    for run in ("r1", "r2", "r3"):
        put(db, "helper_runs", id=run, helper_id="fixer", task_id="k1", job="j", state="working", cap_usd=2)
        put(db, "compute_handles", hand_id=f"h-{run}", run_id=run, kind="sandbox_t2", provider="zeish", state="starting", last_used_at=NOW)
    put(db, "compute_handles", hand_id="b-r1", run_id="r1", kind="browser_t2", provider="kernel", state="starting", last_used_at=NOW)
    put(db, "compute_handles", hand_id="kept", kept=1, kind="sandbox_t2", provider="zeish", state="starting", last_used_at=NOW)
    assert one(db, "SELECT count(*) FROM compute_handles WHERE kind = 'sandbox_t2'") == 4
    hand = dict(kind="sandbox_t2", provider="zeish", state="starting", last_used_at=NOW)
    refused("one run has two computers", put, db, "compute_handles", hand_id="x", run_id="r1", **hand)
    refused("two kept computers", put, db, "compute_handles", hand_id="y", kept=1, **hand)
    refused("running without an address", db.execute, "UPDATE compute_handles SET state = 'running' WHERE hand_id = 'h-r1'")
    db.execute("UPDATE compute_handles SET state = 'destroyed' WHERE hand_id = 'h-r1'")
    put(db, "compute_handles", hand_id="h-r1b", run_id="r1", **hand)
    return "three runs have three computers, a run has one of a kind, a person one kept one, and one that starts has no address yet"


def check_control_blinds():
    db = agent()
    put(db, "compute_handles", hand_id="h", kind="sandbox_t2", provider="zeish", state="running", external_id="vm", last_used_at=NOW)
    frame = lambda step, key="k", line="Fixed line 24": put(db, "computer_frames", hand_id="h", at=NOW + step, step=step, file_key=key, line=line)
    frame(1)
    refused("a step is there twice", frame, 1)
    put(db, "takeovers", id="c1", hand_id="h", reason="user_asked", asked_at=NOW, expires_at=NOW)
    refused("a picture while the person is asked", frame, 2)
    refused("control with nobody in it", db.execute, "UPDATE takeovers SET state = 'active'")
    refused("more than 30 minutes", db.execute, "UPDATE takeovers SET state = 'active', held_by = 'meera', taken_at = ?, expires_at = ?", (NOW, NOW + 1_800_001))
    db.execute("UPDATE takeovers SET state = 'active', held_by = 'meera', taken_at = ?, expires_at = ?", (NOW, NOW + 1_800_000))
    refused("two people have control", put, db, "takeovers", id="c2", hand_id="h", reason="user_asked", asked_at=NOW, expires_at=NOW)
    db.execute("UPDATE takeovers SET state = 'expired'")
    refused("the helper sees again because time ran out", frame, 2)
    frame(2, key=None, line="You had control")
    db.execute("UPDATE takeovers SET state = 'released', note = 'The code is in'")
    frame(3)
    put(db, "takeovers", id="c3", hand_id="h", reason="login", asked_at=NOW, expires_at=NOW)
    db.execute("DELETE FROM computer_frames WHERE at < ?", (NOW + 3,))
    assert one(db, "SELECT count(*) FROM computer_frames") == 1
    return "nobody has to have asked, one person has control, and no picture is kept until they hand back"


def check_versions_come_back():
    db = agent()
    put(db, "artifacts", id="a", channel_id="main", made_by="Quill", kind="doc", title="Venue", current_hash="h3", updated_at=NOW)
    for n in range(1, 51):
        put(db, "artifact_versions", artifact_id="a", n=n, content_hash=f"h{n}", file_key=f"ws/h{n}", author="Quill", created_at=NOW)
    put(db, "artifact_versions", artifact_id="a", n=51, content_hash="h3", restored_from=3, file_key="ws/h3", author="meera", created_at=NOW)
    refused("the same number twice", put, db, "artifact_versions", artifact_id="a", n=51, content_hash="x", file_key="x", author="x", created_at=NOW)
    assert one(db, "SELECT count(*) FROM artifact_versions") == 51
    put(db, "artifacts", id="photo", channel_id="main", made_by="Meera", kind="file", title="Glasshouse", mime="image/jpeg", bytes=9, current_hash="p", updated_at=NOW)
    put(db, "artifact_comments", id="q", artifact_id="a", version_n=51, anchor_json="{}", kind="comment", author_kind="person", author_id="dev", body="A band?", created_at=NOW)
    put(db, "artifact_comments", id="r", artifact_id="a", version_n=51, anchor_json="{}", kind="comment", reply_to="q", author_kind="agent", author_id="ag", body="Quill is asking", created_at=NOW)
    return "of 50 versions the 3rd comes back as the 51st, a photo is a file without a turn, and a comment has an answer"


def check_approvals():
    db = agent()
    card(db, "button")
    for kind in ("workflow", "api", "block"):
        card(db, kind, asked_by_kind=kind, asked_by_id="w")
    card(db, "turn", asked_by_kind="turn", asked_by_id="t1", turn_id="t1")
    refused("a turn's card without its turn", card, db, "x", asked_by_kind="turn", asked_by_id="t1")
    refused("a card for more than 7 days", card, db, "x", expires_at=NOW + 7 * DAY + 1)
    refused("a card that outlives its reason", card, db, "x", deadline_at=NOW + 10, deadline_why="Until noon, when the price ends")
    card(db, "noon", expires_at=NOW + 10, deadline_at=NOW + 10, deadline_why="Until noon, when the price ends")
    refused("a yes from nobody", db.execute, "UPDATE approvals SET status = 'approved' WHERE id = 'button'")
    db.execute("UPDATE approvals SET status = 'approved', decided_by = 'meera', decided_on = 'phone', decided_at = ? WHERE id = 'button'", (NOW,))
    put(db, "turns", id="t2", channel_id="main", person_id="meera", state="idle", resumes_approval="button", created_at=NOW)
    refused("two devices, two sends", put, db, "turns", id="t3", channel_id="main", person_id="meera", state="idle", resumes_approval="button", created_at=NOW)
    return "a button, a workflow and the API get a card without a turn, and one yes starts one turn"


def check_requests_from_a_channel():
    db = agent()
    put(db, "requests", id="q1", direction="in", from_agent_id="launch", person_id="meera", asker_id="meera", tool="mail.send", args_json="{}", why="Asked in march-launch", created_at=NOW)
    refused("the same request twice", put, db, "requests", id="q1", direction="in", from_agent_id="launch", person_id="meera", asker_id="meera", tool="mail.send", args_json="{}", why="x", created_at=NOW)
    card(db, "c1", asked_by_kind="agent", asked_by_id="launch", request_id="q1")
    refused("one request, two cards", card, db, "c2", asked_by_kind="agent", asked_by_id="launch", request_id="q1")
    refused("another agent's card without its request", card, db, "c3", asked_by_kind="agent", asked_by_id="launch")
    return "what a channel asks for becomes one card in the asker's own chat"


def check_commands_once():
    db = agent()

    def revise(key, crash=False):
        """The way every keyed command runs: look, act, write the answer, all in one transaction."""
        db.execute("BEGIN IMMEDIATE")
        before = db.execute("SELECT answer_json FROM done_commands WHERE key = ?", (key,)).fetchone()
        if before:
            db.execute("COMMIT")
            return before[0]
        number = one(db, "SELECT count(*) FROM approvals")
        card(db, f"new-{number}")
        if crash:
            db.execute("ROLLBACK")
            return None
        put(db, "done_commands", key=key, type="revise_approval", input_hash=HASH, answer_json=f'"new-{number}"', at=NOW)
        db.execute("COMMIT")
        return f'"new-{number}"'

    revise("k", crash=True)
    assert one(db, "SELECT count(*) FROM approvals") == 0, "half a command stayed"
    assert revise("k") == revise("k") and one(db, "SELECT count(*) FROM approvals") == 1, "a second card"
    assert revise("other") != revise("k")
    refused("a key twice", put, db, "done_commands", key="k", type="x", input_hash=HASH, at=NOW)
    for name in ("room", "base"):
        put(fresh(name), "done_commands", key="k", type="rooms.react", input_hash=HASH, at=NOW)
    return "the same key gives the same answer and acts once, also after a stop in the middle"


def check_workflows():
    db = agent()
    steps = '[{"id":"late","kind":"command"},{"id":"ask","kind":"ask"}]'
    put(db, "workflows", id="w", title="Unpaid invoices", owner_id="meera", trigger_json='{"kind":"time"}', first_step="late", steps_json=steps, cap_usd=2, updated_at=NOW)
    run = dict(workflow_id="w", version=1, first_step="late", steps_json=steps, state="working", started_by="time", started_at=NOW)
    put(db, "workflow_runs", id="r1", start_key="friday", **run)
    refused("one Friday, two runs", put, db, "workflow_runs", id="r2", start_key="friday", **run)
    put(db, "workflow_runs", id="try", trial=1, **{**run, "started_by": "press"})
    put(db, "workflow_runs", id="try2", trial=1, **{**run, "started_by": "press"})
    for item in range(3):
        put(db, "workflow_steps", run_id="r1", step_id="late", item=item, state="done", output_json="{}")
    refused("a step is done twice after a restart", put, db, "workflow_steps", run_id="r1", step_id="late", item=2, state="working")
    card(db, "c", asked_by_kind="workflow", asked_by_id="r1")
    put(db, "workflow_steps", run_id="r1", step_id="ask", state="needs_you", approval_id="c")
    put(db, "workflow_steps", run_id="try", step_id="ask", state="done", would_do="Write to Sahyadri Tours")
    db.execute("UPDATE workflows SET version = 2, steps_json = '[]'")
    assert one(db, "SELECT json_array_length(steps_json) FROM workflow_runs WHERE id = 'r1'") == 2, "a change reached a run that was under way"
    return "a run starts once, no step is done twice, a yes waits inside a run, and a change leaves running ones alone"


def check_schedules():
    db = agent()
    watch = dict(title="Watch hotel prices", instruction="Tell me when it's under ₹6,000", words="Every hour, under ₹6,000", person_id="meera", cron="0 * * * *", time_zone="Asia/Kolkata", created_at=NOW)
    put(db, "watches", id="w1", kind="web_page", helper_id="scout", config_json='{"url":"https://h.test"}', condition_json='{"of":"price","is":"under","value":6000}', enabled=1, next_run_at=NOW, **watch)
    for kind in ("check_in", "day_end", "code"):
        put(db, "watches", id=kind, kind=kind, **watch)
    refused("it's on and never comes", put, db, "watches", id="w2", kind="time", enabled=1, **watch)
    return "a schedule says what to do, who does it, on what condition and when next"


def check_memory():
    db = agent()
    fact = dict(scope="workspace", topic="Venue", content="Meera likes the Glasshouse", created_at=NOW, updated_at=NOW)
    refused("a memory from nowhere", put, db, "memory_items", id="m0", **fact)
    for n in range(20):
        put(db, "memory_items", id=f"m{n}", source_ref="you_said_it", is_guess=0, **{**fact, "content": f"fact{n}"})
        message(db, f"g{n}", f"word{n}")
    put(db, "memory_items", id="h", source_ref="item://tasks/task/1", helper_id="scout", **{**fact, "scope": "helper"})
    assert one(db, "SELECT is_guess FROM memory_items WHERE id = 'h'") == 1, "a memory counts as certain when nobody said so"
    db.execute("DELETE FROM memory_items WHERE id IN ('m0', 'm5')")
    db.execute("DELETE FROM messages WHERE id = 'g0'")
    db.execute("VACUUM")                                 # it may number plain rows anew
    find = "SELECT m.id FROM memory_fts f JOIN memory_items m ON m.n = f.rowid WHERE memory_fts MATCH ?"
    assert db.execute(find, ("fact19",)).fetchall() == [("m19",)] and db.execute(find, ("fact5",)).fetchall() == [], "search finds someone else's words"
    assert found(db, "word19") == ["g19"] and found(db, "word0") == []
    return "a memory has a source and is a guess until someone said it, and search still fits after the file was tidied up"


def check_temporary_chat():
    db = agent()
    message(db, "keep", "launch plans")
    refused("a temporary chat without an end", put, db, "channels", id="temp_1", kind="temporary", title="x", created_at=NOW)
    put(db, "channels", id="temp_1", kind="temporary", title="Not remembered", ends_at=NOW + DAY, created_at=NOW)
    put(db, "turns", id="tt", channel_id="temp_1", person_id="meera", state="completed", created_at=NOW)
    put(db, "step_events", turn_id="tt", kind="TurnStarted", payload_json="{}", created_at=NOW)
    message(db, "gone", "launch secrets", channel="temp_1", turn_id="tt")
    message(db, "gone2", "yes", channel="temp_1", reply_to="gone")
    put(db, "tasks", id="tk", source_channel_id="temp_1", title="x", status="working", started_by_kind="person", created_at=NOW, updated_at=NOW)
    put(db, "helper_runs", id="tr", helper_id="scout", task_id="tk", job="j", state="working", cap_usd=1)
    db.execute("UPDATE turns SET task_id = 'tk', helper_run_id = 'tr' WHERE id = 'tt'")
    put(db, "compute_handles", hand_id="th", run_id="tr", kind="sandbox_t2", provider="zeish", state="destroyed", last_used_at=NOW)
    put(db, "takeovers", id="to", hand_id="th", turn_id="tt", reason="login", asked_at=NOW, expires_at=NOW)
    card(db, "c1", asked_by_kind="turn", asked_by_id="tt", turn_id="tt", task_id="tk")
    card(db, "c2", asked_by_kind="turn", asked_by_id="tt", turn_id="tt", replaced_by="c1")
    put(db, "artifacts", id="ta", channel_id="temp_1", made_by="x", kind="doc", title="x", current_hash="h", updated_at=NOW)
    put(db, "artifact_versions", artifact_id="ta", n=1, content_hash="h", file_key="k", author="x", created_at=NOW)
    put(db, "ui_events", channel_id="temp_1", type="message_completed", ref_id="gone", created_at=NOW)
    assert found(db, "launch") == ["gone", "keep"]
    db.execute("DELETE FROM channels WHERE id = 'temp_1'")
    assert found(db, "launch") == ["keep"] and found(db, "secrets") == [], "search still finds it"
    for table, left in dict(turns=1, step_events=0, messages=1, tasks=1, helper_runs=0, approvals=0, artifacts=0, artifact_versions=0, ui_events=0).items():
        assert one(db, f"SELECT count(*) FROM {table}") == left, f"{table} kept something"
    return "a temporary chat leaves no row and no search result"


def check_search_and_states():
    db = agent()
    message(db, "a", "", state="streaming")
    db.execute("UPDATE messages SET plain_text = 'The Glasshouse fits', state = 'complete' WHERE id = 'a'")
    assert found(db, "glasshouse") == ["a"]
    db.execute("UPDATE messages SET plain_text = '', parts_json = '[]', state = 'removed' WHERE id = 'a'")
    assert found(db, "glasshouse") == [], "a removed message is still found"
    for state in ("checking", "unclear"):
        db.execute("UPDATE turns SET state = ? WHERE id = 't1'", (state,))
    refused("an unclear act with nothing to ask", db.execute, "UPDATE tasks SET reconciliation_state = 'pending' WHERE id = 'k1'")
    put(db, "ui_events", type="error", ref_id="t1", payload_json='{"code":"PROVIDER_DOWN","retryAt":1}', created_at=NOW)
    assert one(db, "SELECT json_extract(payload_json, '$.code') FROM ui_events") == "PROVIDER_DOWN"
    db.executemany("INSERT INTO skills (id, name, line, text, origin, state, pattern_key, updated_at) VALUES (?, 'Invoice', 'l', 't', 'me', ?, ?, 1)", [("s1", "refused", "p1"), ("s2", "saved", "p2")])
    refused("the same skill is offered again after a no", put, db, "skills", id="s3", name="x", line="l", text="t", origin="me", state="offered", pattern_key="p1", updated_at=NOW)
    return "search follows a message from streaming to removed, events keep what they said, and a no to a skill is remembered"


def check_screens():
    db = agent()
    screen = dict(person_id="meera", why="asked", catalog="parts@1", body_json="{}", made_by="model", made_at=NOW)
    put(db, "live_screens", id="s1", **screen)
    put(db, "live_screens", id="s2", previous_id="s1", last_change="Only what's urgent", picks_json='{"menu":{"style":0}}', **screen)
    refused("kept, and nowhere to be found", db.execute, "UPDATE live_screens SET kept = 1 WHERE id = 's2'")
    db.execute("UPDATE live_screens SET kept = 1, route = '/l/menu' WHERE id = 's2'")
    db.execute("DELETE FROM live_screens WHERE id = 's1'")
    assert one(db, "SELECT previous_id IS NULL FROM live_screens")
    return "a screen knows what was picked, what changed and where it's kept"


def check_room():
    db = fresh("room")
    say = dict(author_kind="agent", author_id="launch", helper_id="quill", for_user="lina", parts_json="[]", created_at=NOW, updated_at=NOW)
    put(db, "messages", id="m1", plain_text="I'd take the Glasshouse", **say)
    put(db, "messages", id="m2", reply_to="m1", plain_text="Me too", mentions_json='["dev"]', **say)
    for person in ("dev", "lina"):
        put(db, "reactions", message_id="m1", by_id=person, mark="vote:glasshouse", at=NOW)
    refused("one person votes twice", put, db, "reactions", message_id="m1", by_id="dev", mark="vote:glasshouse", at=NOW)
    assert one(db, "SELECT count(*) FROM reactions WHERE mark = 'vote:glasshouse'") == 2 and found(db, "glasshouse") == ["m1"]
    return "a channel has answers, votes and search"


def check_doc():
    db = fresh("doc")
    for n in range(5):
        put(db, "updates", body=bytes([n]), by_id="person:meera", at=NOW)
    db.execute("BEGIN")
    put(db, "snapshot", id=1, state=b"all", up_to_seq=3, saved_n=1, saved_hash="h", at=NOW)
    db.execute("DELETE FROM updates WHERE seq <= 3")
    db.execute("COMMIT")
    refused("two states of one document", put, db, "snapshot", id=2, state=b"", up_to_seq=0, saved_n=1, saved_hash="h", at=NOW)
    db.execute("DELETE FROM updates")
    put(db, "updates", body=b"x", by_id="helper:quill", at=NOW)
    assert one(db, "SELECT seq FROM updates") == 6, "a number is used again, so the snapshot would hide a new change"
    return "an open document is one state and the changes after it"


def check_task_talk():
    db = agent()
    message(db, "m1", "In the chat")
    message(db, "m2", "Leave out the ones who only do weddings", task_id="k1")
    assert one(db, "SELECT count(*) FROM messages WHERE channel_id = 'main' AND task_id IS NULL") == 1, "what's said on a task's page shows in the chat"
    refused("a reason for an idea that can't be read", db.execute, "UPDATE tasks SET suggestion_json = 'why' WHERE id = 'k1'")
    db.execute("DELETE FROM tasks WHERE id = 'k1'")
    assert found(db, "weddings") == [], "a deleted task's talk can still be found"
    return "a task keeps what was said on its own page"


if __name__ == "__main__":
    checks = [f for name, f in list(globals().items()) if name.startswith("check_")]
    for number, check in enumerate(checks, 1):
        print(f"ok {number} {check()}")
