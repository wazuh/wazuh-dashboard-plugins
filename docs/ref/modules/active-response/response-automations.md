# Response Automations

The **Response Automations** application configures an active response from a single view: which findings start it, what it runs, and on which agents. It is available under **Security operations > Response Automations**.

It does not replace the **Active Responses** and **Alerting** applications. Each automation consists of one active response and one Active Response monitor, which remain visible and editable there.

| In Response Automations    | Stored as                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------- |
| **When a finding matches** | The indices, the query, and the trigger of an Active Response monitor, in **Alerting** |
| **Run this response**      | The executable, extra arguments, type, and timeout of an entry in **Active Responses** |
| **On these agents**        | The location of that entry: `Local`, `Defined agent`, or `All`                         |
| **On or off**              | The state of the monitor                                                               |

---

## Create an automation

1. Open **Response Automations** and select **Create automation**.
2. Optionally, select one of the common responses. It fills in every step, and all the values can be changed afterwards. The ones marked **Needs your own script** require an executable that the agent does not include.
3. Complete the steps:
   - **When a finding matches** — One or more conditions on the fields of the findings. The recommended field is **Detection rule**, because the titles of some findings change with each event.
   - **Run this response** — `block-ip` and `disable-account` are included with the agent. Any other executable must be available on the agent beforehand. **Undo it automatically** makes the active response stateful.
   - **On these agents** — The agent that reported the finding, one specific agent, or every agent.
   - **Name it** — The name of both the active response and the monitor.
4. Review **What will happen**. It describes the automation and lists the findings of the last 7 days that match the conditions, so that conditions that are too broad can be detected before anything runs. It also warns when the matching findings lack the field that the executable requires (`source.ip` for `block-ip`, `user.name` for `disable-account`).
5. Select **Create automation**. Saving can take about 10 seconds.

![Create response automation](./images/22-response-automations-editor.png)

> **Important:** a new automation starts with the findings that arrive after its first check, which takes place up to one minute after it is created.

To use an active response that already exists, select **Use an existing one** in the **Run this response** step. The indexer allows a limited number of active responses, 10 by default (`plugins.notifications.max_active_responses`), and several automations can share one.

---

## Manage the automations

The list shows, for each automation, when it runs, what it runs and where, and how many times it ran in the last 3 days. The number of runs links to the execution records in **Incident Response**.

![Response Automations list](./images/23-response-automations-list.png)

- **Turn off** — The automation stops running on new findings.
- **Turn on** — The automation runs again. It also runs on the matching findings that arrived while it was off.
- **Delete** — Deletes the monitor and, unless the option is cleared, the active response when no other automation uses it. Deleting an automation does not undo the actions that already ran.

The active responses that no monitor starts are listed at the top, with the option to choose what starts them.

---

## Limitations

- An automation that uses **is not** also needs a condition that states what to match, and requires all the conditions to match.
- **contains** distinguishes between uppercase and lowercase.
- Monitors with several triggers, or with queries that the conditions cannot represent, are listed as **Custom monitor** and are edited in **Alerting**.
