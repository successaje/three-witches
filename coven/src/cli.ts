#!/usr/bin/env node
// cli.ts — dispatcher for coven commands.
//
// Usage:
//   node coven/src/cli.ts summon <subjectPath>
//   node coven/src/cli.ts trial <subjectPath> [--games N]

import { summonCommand } from "./summon-command.ts";
import { trialCommand } from "./trial-command.ts";

const command = process.argv[2];
const args = process.argv.slice(3);

if (!command) {
  console.error("Usage: coven <command> [args]");
  console.error("");
  console.error("Commands:");
  console.error("  summon <subjectPath>              Summon witches a, b, and c");
  console.error("  trial <subjectPath> [--games N]   Run N trials (default 1000)");
  process.exit(1);
}

switch (command) {
  case "summon":
    await summonCommand(args);
    break;
  case "trial":
    await trialCommand(args);
    break;
  default:
    console.error(`Unknown command: ${command}`);
    console.error("Run 'coven' with no arguments to see usage.");
    process.exit(1);
}
