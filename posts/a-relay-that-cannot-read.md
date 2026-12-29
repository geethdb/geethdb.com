---
description: Reach a database behind a router without opening a port. How the geethdb relay passes connections on without being able to read them, and what it still sees.
date: 2026-12-29
shape: groups
field: deep
---
# A relay that cannot read what it passes on

The computer with your database is at home or in a small office. You would like to reach it from elsewhere. But the router belongs to somebody else, or the provider does not give you an address of your own, so nobody can call in.

The common answer is a service in the middle. Your computer calls the service, you call the service, and it connects the two. It also means that somebody in the middle holds all of your data in their hands, if they want to look.

## Call out, then hand over

A relay of geethdb is the same program as the database, started with another command on any computer that can be reached, such as a small rented one.

1. Your server calls the relay and keeps the line open. Calling out works from behind nearly every router.
2. Somebody connects to the relay, at a port that belongs to your server.
3. The relay tells the server, and the server calls once more, for this one caller.
4. The relay passes on what comes from one side to the other.

The important part is where the encryption begins and ends. It begins on the computer that connects, and ends at your server. The relay is in the middle of the wire, not at the end of it. It sees bytes that mean nothing to it.

## Who may come in

The relay does not decide that either. Your server does, and unless you say otherwise, it only talks to devices that you have invited. Each of them has a certificate, and your server checks it by itself. So even whoever has taken over the relay does not get in.

There was one trap in this. A program on the same computer as the database has more rights than one from outside. A caller through the relay arrives on a line that your own server has opened, which looks rather local. So geethdb marks such callers, and they never count as local.

## What the relay does see

- Who connects, when, and how much they send.
- It can cut everybody off, simply by stopping.
- The address of a caller comes from the relay, so your journal is only as honest as the relay in this one point.

And it has not been across the real internet yet. It was tested with real programs on one computer, and nobody from outside has checked it.

## Set it up

```
geethdb relay add office --at relay.example.com
geethdb relay
```

The first line, on the rented computer, shows a command for your server. Run it there, and that is all: nothing to open in the router. [A relay](/docs/relay/) has the details, and [Connecting over the internet](/docs/devices/) tells when you do not need one.
