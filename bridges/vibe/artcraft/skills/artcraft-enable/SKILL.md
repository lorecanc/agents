---
name: artcraft-enable
description: Enable ArtCraft MCP servers in this project by server name or group
  (office, visual, motion, 3d, all)
user-invocable: true
disable-model-invocation: true
---

Run the brief in the current main agent. The text after the skill invocation is $request.

Enable the ArtCraft MCP servers requested in $request for this project. If no selection was
given, ask which servers or group to enable. Load the `artcraft` skill and follow **Enable
servers in a project** for group membership, the config merge and connection verification.
