---
title: 'After ElixirConf US 2026: AI feels stalled, and Elixir has a chance to lead'
date: 2026-12-11T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Notes from ElixirConf US 2026: the AI conversation felt flat and a bit lost. Elixir can turn that into an opportunity, with better tooling and a foundation.'
---

In early September, I was at [ElixirConf US 2026](https://elixirconf.com/) in Chicago. It took me a while to write down my thoughts,
because they're not the ones I expected to have. I came back with a feeling I didn't have the year
before: when it comes to AI and LLMs, the community seemed a bit lost, and a bit stalled.

These are notes, not a report. They're my impressions, from the talks I saw and the conversations I had
in the hallways.

## A community a bit lost

Part of it is the pace. Models, tools and practices change every few weeks. What you learned in the
spring is outdated by the fall, and it's hard to build a stable opinion, let alone a stable codebase, on
ground that keeps moving.

The other part surprised me more: people struggle to find new use cases. Everyone has tried the chatbot,
the summary, the code assistant. Beyond that, many of the people I talked to weren't sure what to build
next, or whether it was worth building at all.

And it wasn't only the attendees. Talking with sponsors, I had the same feeling. Everyone is moving
fast, shipping AI features and adopting new tools, but nobody seemed quite sure where all of this is
going. A lot of speed, not much direction.

## Processes are the interesting part, and the hard part

The most interesting conversations weren't about models. They were about processes: how to use agentic
workflows to improve the software engineering lifecycle itself. Reviewing code, triaging issues, writing
and maintaining tests, keeping documentation up to date, running several agents on the same project.

But here too, I saw people struggling. Everyone agrees there's something there. Few have found a way to
make it work reliably in their team, with the right balance between what the agent does on its own and
where the human stays in the loop.

Part of the problem is well known by now: the greatest strength of LLMs is that they produce a lot of
output, and their greatest weakness is that they produce a lot of output. Producing it became cheap.
Auditing it didn't.

The talk that showed it can work was Zach Daniel's closing keynote,
[Exoskeletons, not Autopilots](https://www.youtube.com/watch?v=7smgEJkgqO8). His point: build AI tooling
that augments engineers, like an exoskeleton, rather than an autopilot that replaces them and leaves no
one accountable. At Remedy, his team introduced agents step by step: first writing code with agents,
then a bot running in CI, then access to internal tools through MCP, then agents triggered by the team's
workflows, and finally proactive agents that update documentation, look for bugs and write release
notes every night. The result is more than 2,000 changes a month, about four deploys a day, and fewer
than 1% of them rolled back.

What I take from it is that the gains didn't come from one big agent, but from many small steps, each
one adding productivity while keeping engineers in charge. That's a lot of patient work, and I think
it's exactly what most teams were missing.

## The talks felt flat

On the stage, the AI talks felt redundant. We saw libraries, good practices and design patterns, but
many of them covered the same ground as the year before, or as each other. Wrappers around an API,
retrieval with embeddings, prompts as code. Useful, but nothing that moved the conversation forward.

I don't say this as a criticism of the speakers. I think it reflects where we are: the easy things have
been done, and the next step isn't obvious yet.

The same feeling shows in the ecosystem itself. There were no big changes in Ecto, Phoenix or Elixir
this year. The gradual type system is a great addition, and it will make LLMs more reliable at writing
Elixir code, since the compiler can catch more of their mistakes. But it is the continuation of work
started years ago, and it feels like the community is looking for its next step.

## Why this is Elixir's opportunity

I think this pause is a great opportunity for Elixir, for two reasons.

The first is that Elixir is one of the best languages for writing code with an LLM. The syntax is small
and consistent, the code is expressive, data is immutable, and functions are explicit about what they
take and return. Pattern matching and small modules make code easy to read, for humans and for models.
I'm not the only one saying it: José Valim makes the case in
[Why Elixir is the best language for AI](https://dashbit.co/blog/why-elixir-best-language-for-ai),
based on [a study by Tencent](https://autocodebench.github.io) where Elixir had the highest completion
rate across models, among 20 programming languages.

The second is that the BEAM already has the tools that agentic workflows need, and that other
ecosystems are rebuilding from scratch:

- **Processes** are a natural fit for agents: one process per agent, per conversation or per task,
  cheap, isolated, and running in parallel.
- **Supervisors** handle the failures that LLM calls and tools produce all the time: timeouts, rate
  limits, bad outputs.
- **Long-running and durable work** is already solved, with GenServers, and with libraries like Oban
  for jobs that must survive a restart.
- **LiveView and PubSub** make it easy to stream an agent's progress to a user, and to put a human in
  the loop with a real-time interface.

And none of this is specific to AI. The same building blocks work for any workflow, agentic or not.

So I think Elixir should invest in two things.

## First: tooling to develop with LLMs

The first is the developer experience of writing Elixir *with* an LLM. The language is a good fit, but
the tooling around it can do much more:

- **Running agents in parallel** on the same project: several servers, test suites and databases side
  by side, without conflicts. Today it takes a few manual changes, which I described in
  [a previous article](/blog/parallel-agents-phoenix/). It should work out of the box.
- **Introspection for the LLM.** The BEAM is one of the most introspectable runtimes there is: you can
  look at any running process, its state, its messages. Exposing that to agents through MCP servers,
  LSPs and similar tools would let them understand a running application, not only its source code.
- **Keeping the human in the loop.** Better tools shouldn't mean the agent works alone. They should make
  it easier for the developer to see what the agent does, understand it, and decide.

## Second: a foundation to build agentic features

The second is the libraries to build applications *on top of* LLMs. Today, Elixir has no official LLM
client, no standard way to write agents, no reference for retrieval. There are good libraries for each
of these, but no consensus, and every project picks a different stack.

And calling a model is the easy part. The hard part is running agentic workflows at scale: hundreds,
then thousands of agents at the same time, and everything around them. Debugging an agent that took a
wrong turn ten steps ago. Auditing what each agent did, with which data and which permissions. Securing
the tools they can call. Keeping performance and costs under control. This layer around the model, the
loop, the tools, the context and the guardrails, is what people call the *harness*, and it's where most
of the work is.

That's also where the BEAM shines. Isolated processes, supervision trees, distribution across nodes,
`:telemetry`, and the ability to inspect and trace any running process were built for exactly this kind
of system: many small, concurrent, long-running units of work that fail and must be observed.

Elixir has done this before. Phoenix became the foundation for the web, and LiveView the foundation for
reactive interfaces. Both gave the community a shared base, shared conventions, and a place where
effort adds up instead of being spread across competing projects.

I think AI and LLMs need the same thing in Elixir: a foundation for model clients, tools, agents and
workflows, and the harness to run them at scale, built on what the BEAM already does well. Something people can rely on to build the next
generation of applications, instead of choosing between a dozen half-finished options.

## Wrapping up

The AI conversation felt stalled this year, at ElixirConf and elsewhere. I don't see that as bad news.
It's the moment when the hype fades and the solid foundations get built. Elixir has the language and the
runtime for it. What it needs now is the tooling and the shared base, and the community is well placed to
build both.

If you were in Chicago and felt the same, or the opposite, I'd love to hear about it.
