# Architecture notes

## Why four frameworks at once

RICE rewards reach, WSJF rewards cost of delay per job size, Kano describes
the shape of satisfaction, and MoSCoW records commitments. Any one of them
alone produces a rank that a stakeholder can game by choosing the framework
that favors a pet item. Blending them with explicit weights turns that
argument into a visible tradeoff, and the contested flag marks items where
RICE and WSJF rank far apart so the disagreement gets discussed instead of
averaged away.

## Normalization

RICE spans orders of magnitude because reach does. Linear normalization
against the maximum would crush every mid-list item toward zero whenever one
item has huge reach. The log scale keeps ordering intact while spreading
scores across the range, at the cost of compressing the top gap. That trade
is right for a planning conversation.

## Planning order

The fill walks items in rank order but only among those whose dependencies
are placed, which keeps a high ranked dependent from stealing capacity ahead
of the base work it needs. Same-quarter dependencies are allowed because
teams sequence inside a quarter; the report lists quarter contents in
placement order so the sequence stays visible.

Blocked and oversized are separate statuses on purpose. Blocked means the
chain broke somewhere upstream and names the culprit. Oversized means the
item itself needs splitting before any capacity conversation makes sense.

## Sensitivity shape

One estimate moves at a time. Joint movement would produce wider ranges and
less actionable output; the point is naming the single estimate worth
rechecking before the planning meeting. Confidence moves in points rather
than percent because confidence is already a fraction with a hard ceiling.

## Determinism

Every sort ends in an id comparison, reports carry no timestamps, and the
same input produces byte identical output. Planning artifacts get diffed in
review, so stable bytes matter more than pretty ones.
