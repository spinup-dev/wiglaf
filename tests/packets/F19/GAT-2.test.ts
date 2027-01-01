// GAT-2: the merge bot never leaves main broken. Every branch here lies in a bare remote beside a small repo, and both halves of the bot are the real ones.
// already true: the merge bot was written before these tests, so its honest half passes from the start.
import { groupTests, halvingTests } from './group.ts';
import { handInTests } from './hand-in.ts';
import { landTests } from './land.ts';

halvingTests();
groupTests();
landTests();
handInTests();
