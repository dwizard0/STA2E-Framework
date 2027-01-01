# STA2e Remote

Lets players act as their Star Trek Adventures 2E characters from a web page (phone, tablet or laptop) while the game runs in MapTool.

Needs the **Star Trek Adventures 2E** add-on (net.wizardsgate.sta2e) in the same campaign, and the relay server (`api.php`, in [src/STA2e-Relay](../STA2e-Relay/README.md)) installed on a web server.

- The GM types **/staremote** to open the link window.
- One **connection** per player. The GM assigns characters to it and sends the player the connection's link.
- From the link, the player can roll tasks (attribute + department, focus, Difficulty, complication range, free bonus dice, extra dice for Momentum or Threat, bonus Momentum on success, Perfect Opportunity, and an assist die from the group's active ship including Reserve Power), change their Stress, spend Determination and chat as their character.
- Every command runs in the GM's MapTool through the STA 2E add-on, and only for characters assigned to that connection. Rolls show in MapTool chat like any other roll, and Momentum, Threat and one-time Difficulty modifiers are updated the same way.
- The link window must be open on the GM's MapTool, with **Link on**, while players use their pages.
- MapTool's **Enable External Macro Access** preference must be on (the add-on uses REST.post to reach the server).
- The server's GM key and the players' links are kept in the campaign, so the remote link works from any computer that opens it. MapTool sends that data to every client, so a player could read them from chat. **New GM key** (on the server card) and **New link** (on each connection) replace them; the old ones stop working at once. Both need relay version 2.
- Players see their characters' awards and can use them, and answer a hit (avoid or accept) themselves. This needs relay version 3.
- The **Actions** tab lists the bridge and personal actions. Actions without a roll work on the active ship (Evasive Action, Attack Pattern, Reroute Power, shields and weapons, and so on). Rolled actions open the Roll card.
- **Melee and Ranged Attacks** from the Actions tab pick a target the players can see and a weapon; **Apply Injury** on the result hits the target, who then chooses whether to avoid it.
- **Fire: Energy Weapon** and **Fire: Torpedo** pick a target ship the players can see and one of the active ship's weapons (with a salvo, Area or Spread, a Targeting Solution's system, or a found weakness as Piercing). **Apply damage** on the result works the damage out as the STA 2E window does.
- **Assists** (Assist, Assist (Command), Direct, Assist Helm) are rolled from the page: the die is banked for the next task of the character or ship they help.
- Players can roll toward an **extended task** or a **challenge**: Done marks its track, or the key task they completed, and under a time limit the time it took. An **opposed Difficulty** set against their character, and **assists** banked for it from other windows, are used like in the STA 2E window.
- **List this game in the lobby** (on the server card) lets players pick their connection at the relay's address, with its PIN or by asking you. It's off until you tick it. **Players can ask to join** turns join requests off. Both need relay version 4.
- Needs the STA 2E add-on 1.10.0 or newer; the window warns if it's older.
