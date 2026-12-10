/**
 * The agent bridge (UI SDK): every UI SDK part on the page – the filter
 * chips, the tabs, the switches, the menus, the buttons – read as state and
 * driven through its own API, for an agent built into the browser (WebMCP:
 * `snapshot`, `query`, `act`) instead of clicks on pixels.
 *
 * Nothing the explorer offers is destructive: a filter, a selection, the
 * half-month or the language are all one press away from undone, and they
 * reach the same `onValueChange`/`onCheckedChange` callbacks – and so the
 * same `reduce` – as a person's press. So the bridge lets every step run
 * except those on a control marked `data-agent-confirm`, which stay the
 * person's. In a browser without WebMCP the registration does nothing; the
 * bridge itself still serves `window.__alpenAgent`, which the e2e suite
 * reads.
 */
import { createAgent, registerTools } from "@ui-sdk/react/agent";
import type { AgentAction } from "@ui-sdk/react/agent";

/** A control the person marked as theirs is never pressed by the agent. */
const allow = (step: AgentAction) => !step.confirm;

let started = false;

/**
 * Starts the bridge once per document. The bridge finds the parts already
 * mounted and registers the ones that follow, so the explorer's first effect
 * is early enough; it has no `destroy`, hence the flag instead of a cleanup.
 */
export const startAgentBridge = () => {
  if (started) return;
  started = true;
  const agent = createAgent({ allow });
  // Asked twice on purpose: `registerTools` wants an `allow` of its own for
  // the agent we did not write, and the docs ask every one to check `confirm`.
  registerTools(agent, { allow });
  (window as unknown as { __alpenAgent?: typeof agent }).__alpenAgent = agent;
};
