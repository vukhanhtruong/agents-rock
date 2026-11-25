---
client: Acme Corp
title: Acme Online Booking
subtitle: Proposal: online booking with automatic reminders
prepared_for: Acme Corp, front desk team
date: 2026-10-29
client_tech_level: non-tech
currency: USD
cloud: other
source_architecture: ../ARCHITECTURE.md
source_estimation: ../estimation.json
---

## Executive summary

Your customers book by phone today, and every double-booking costs you a client.[^brief] We will build an online booking system with automatic reminders for **$10,000 – $14,000**.

### Background and objectives

Acme staff manage appointments by hand. The goal: customers book online, reminders go out automatically, and no slot is ever booked twice. Reminders cut missed appointments by about 30%.[^reminders-study]

## Proposed solution

One new system with two parts: the booking page your customers see, and reminders that go out on their own.

```mermaid
%% caption: How a customer books
flowchart LR
  a["Pick a free slot"] --> b["Confirm"] --> c["Reminder the day before"]
```

## Price

| Feature | What you get | Price (USD) |
| --- | --- | --- |
| Online booking | Customers pick a free slot; double-booking is impossible | $6,400 – $9,000 |
| Automatic reminders | Customers get an email before their appointment | $3,600 – $5,000 |
| **Total** | | **$10,000 – $14,000** |

## Assumptions and exclusions

- Text-message reminders are not included.
- Recurring bookings are not included.
- We assume all bookings happen in a single timezone.

## How it works

The booking system runs online in your own account, so customers can book from any phone.

```architecture
file: diagrams/booking.json
caption: Where the booking system runs
```

### Hosted online or installed at the desk

| Option | Strengths | Weaknesses |
| --- | --- | --- |
| Hosted online (proposed) | Customers book from any phone. Nothing to install. | A small monthly hosting bill. |
| Installed at the front desk | No monthly bill. | Customers still have to phone to book. |

## Hosting and security

The booking system runs in your own online account, reachable only over an encrypted connection, with a daily backup.

### Monthly running costs

Hosting is billed to your own account at the provider's list prices; we size it with you before go-live.

## Delivery plan and acceptance

Two milestones. First the booking core ($7,600 – $10,600), then the reminders ($2,400 – $3,400). You see a working demo every week, and each milestone ends with your sign-off before the next one starts.
