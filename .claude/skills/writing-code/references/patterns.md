# The 22 patterns, and their place here

The list is the one at [refactoring.guru](https://refactoring.guru/design-patterns/typescript). A pattern is an answer. Look for the question first. If the plain function is clear, keep the plain function.

## Making things

| Pattern | Where it belongs here | Leave it alone when |
| --- | --- | --- |
| [Factory Method](https://refactoring.guru/design-patterns/factory-method) | `createSandbox(kind)`, channel adapters, model clients: made by name from the folder registry | There is one kind, and no second in the plan |
| [Abstract Factory](https://refactoring.guru/design-patterns/abstract-factory) | The set of ports: `realPorts()` for production, `fakePorts()` for tests. Each gives a whole matching family | You only need one of the family |
| [Builder](https://refactoring.guru/design-patterns/builder) | The prompt (`PromptBuilder` adds parts in a fixed order) and test data (`aTask().waitingFor('Rohan')`) | An object literal says it as well |
| [Prototype](https://refactoring.guru/design-patterns/prototype) | Cloning a clean computer snapshot for a swarm. Duplicating a file or a template | Spreading an object is enough |
| [Singleton](https://refactoring.guru/design-patterns/singleton) | **Don't write one.** Make the thing once in `compose.ts` and pass it in | Always. A global hides an input and breaks tests |

## Putting things together

| Pattern | Where it belongs here | Leave it alone when |
| --- | --- | --- |
| [Adapter](https://refactoring.guru/design-patterns/adapter) | Everything outside: Telegram, Slack, Zeish, Kernel, Steel, Gmail, R2, Bifrost, MCP servers. assistant-ui's runtime on the web | It's our own code. Change the code |
| [Bridge](https://refactoring.guru/design-patterns/bridge) | Blocks and screens: what a card shows (`CardModel`) is apart from how the web, the phone and Telegram draw it | There's one way to draw it |
| [Composite](https://refactoring.guru/design-patterns/composite) | A plan with steps inside steps. Document blocks. Workflow groups | It's a flat list |
| [Decorator](https://refactoring.guru/design-patterns/decorator) | Around every outside tool: `withScopes(withBudget(withAudit(withRetry(tool))))`. Each adds one thing and keeps the interface | The extra belongs to one tool only |
| [Facade](https://refactoring.guru/design-patterns/facade) | Each package's `index.ts`. `TaskBoard` in front of actor, search and notices | It would only pass calls along |
| [Flyweight](https://refactoring.guru/design-patterns/flyweight) | Sheet cell styles, icon pictures, file bodies stored once by hash | There are a few hundred objects |
| [Proxy](https://refactoring.guru/design-patterns/proxy) | The lease check in front of a computer. The egress proxy that adds a secret on the way out. Lazy loading of editors | No access, cost or delay to control |

## Acting

| Pattern | Where it belongs here | Leave it alone when |
| --- | --- | --- |
| [Chain of Responsibility](https://refactoring.guru/design-patterns/chain-of-responsibility) | The policy gate. Gateway middleware. The list of models to try | Every step always runs and none can stop it. Then it's a list of calls. The gate runs them all and takes the strictest answer, but "never" stops it |
| [Command](https://refactoring.guru/design-patterns/command) | Everything a person or a helper can do. It can be checked, shown on a card, logged, repeated and undone because it's an object | It's a private step inside one command |
| [Iterator](https://refactoring.guru/design-patterns/iterator) | Model answers, pages of results, long logs: `AsyncIterable`, `for await`, Rust's `Stream` | It fits in memory and has an end |
| [Mediator](https://refactoring.guru/design-patterns/mediator) | The room: people and helpers talk to it, and it decides who hears what and who answers | Two things talk. Let them |
| [Memento](https://refactoring.guru/design-patterns/memento) | File versions, `undo` of every command with risk `change`, the copy of a computer | The change can be worked out backwards |
| [Observer](https://refactoring.guru/design-patterns/observer) | `ui_events` to the screens, `records.changed` to watches and workflows | The sender needs an answer. Then call it |
| [State](https://refactoring.guru/design-patterns/state) | Turns, tasks, approvals, takeover, a computer's life. A table of allowed moves, and anything else is refused | There are two states. Use a boolean |
| [Strategy](https://refactoring.guru/design-patterns/strategy) | Which model, which sandbox tier, which browser, which exporter, `HarnessProfile` | One branch, used once |
| [Template Method](https://refactoring.guru/design-patterns/template-method) | The shared test suites: the steps are fixed and each block or driver fills in its part. **As a function that takes the parts**, not as a base class | You'd need to override half of it |
| [Visitor](https://refactoring.guru/design-patterns/visitor) | Walking a document or a workflow for export, search text and permission checks. In TypeScript a `switch` over the union, with the compiler checking that every kind is handled | New kinds come more often than new walks |

## Four of them, worked through

**State, as a table.** The moves are data, so a test can check all of them.

```ts
import type { TaskStatus } from '@app/protocol';

const MOVES: Readonly<Record<TaskStatus, readonly TaskStatus[]>> = {
  suggested: ['working', 'resolved'],
  working: ['needs_input', 'ready_for_review', 'failed', 'resolved'],
  needs_input: ['working', 'resolved'],
  ready_for_review: ['working', 'resolved'],
  failed: ['working', 'resolved'],
  resolved: ['working'],
};
export const canMove = (from: TaskStatus, to: TaskStatus): boolean => MOVES[from].includes(to);
```

**Chain of Responsibility, for the policy gate.**

```ts
import type { PolicyDecision, PolicyInput, PolicyRule } from '@app/protocol';

const STRICT = { allow: 0, ask: 1, deny: 2, never: 3 } as const satisfies Record<PolicyDecision['kind'], number>;

export class PolicyGate {
  constructor(private readonly rules: readonly PolicyRule[]) {}

  async decide(input: PolicyInput): Promise<PolicyDecision> {
    let strictest: PolicyDecision | null = null;
    for (const rule of this.rules) {
      const decision = await rule.evaluate(input);
      if (decision?.kind === 'never') return decision;                 // the chain stops here
      if (decision && (!strictest || STRICT[decision.kind] > STRICT[strictest.kind])) strictest = decision;
    }
    return strictest ?? { kind: 'ask', reason: 'No rule knows this tool', standingAllowed: false };
  }
}
```

The last line matters. When nobody decides, it asks.

**Decorator, around a tool.**

```ts
import type { Tool } from '@app/protocol';

type Wrap = (tool: Tool) => Tool;

export const withRetry = (times: number): Wrap => (tool) => ({
  ...tool,
  async call(args, how) {
    let result = await tool.call(args, how);
    for (let left = times; !result.ok && result.error.code === 'PROVIDER_DOWN' && left > 0; left -= 1) result = await tool.call(args, how);
    return result;
  },
});
export const wrap = (tool: Tool, ...wraps: readonly Wrap[]): Tool => wraps.reduceRight((inner, outer) => outer(inner), tool);
```

`withRetry` is only for tools whose risk is `read`. An act that failed halfway is unclear, and a person decides.

**Strategy, in Rust.**

```rust
pub enum Place { Companion, QuickTools, Zeish }

pub struct Need { pub keeps_files: bool, pub needs_network: bool, pub companion_online: bool }

pub trait ChoosePlace {
    fn choose(&self, need: &Need) -> Place;
}

/// The cheapest place that can do it.
pub struct CheapestFirst;

impl ChoosePlace for CheapestFirst {
    fn choose(&self, need: &Need) -> Place {
        match need {
            Need { companion_online: true, .. } => Place::Companion,
            Need { keeps_files: false, needs_network: false, .. } => Place::QuickTools,
            _ => Place::Zeish,
        }
    }
}
```
