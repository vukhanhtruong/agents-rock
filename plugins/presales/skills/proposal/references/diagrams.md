# Diagrams — architecture specs (style B) and flow figures

## 1. Architecture figures

An architecture figure is a JSON spec, drawn by `scripts/diagram/` in the
approved style: nested frames by infrastructure (country, cloud, account,
region, network, zone), one coloured tile per service, thick ink arrows, light
background. You say how each frame arranges what it holds; the build places
it and routes the arrows. Put the figure in How it works or Hosting and security:

````
```architecture
file: diagrams/deployment.json
caption: Production on two servers in two zones, with backups in another region
```
````

```json
{
  "title": "Production deployment",
  "desc": "One paragraph saying what the figure shows; it is the figure's accessible text.",
  "icons": "neutral",
  "arrange": "row",
  "groups": [
    { "id": "users", "kind": "plain", "label": "Users", "arrange": "column" },
    { "id": "cloud", "kind": "cloud", "label": "GreenNode: your own account", "arrange": "column" },
    { "id": "vpc", "kind": "network", "label": "VPC: private network", "in": "cloud", "arrange": "row" },
    { "id": "za", "kind": "zone", "label": "Zone A", "in": "vpc", "arrange": "column", "children": ["app1", "db1"] },
    { "id": "zb", "kind": "zone", "label": "Zone B", "in": "vpc", "arrange": "column", "children": ["app2", "db2"] },
    { "id": "app1", "kind": "server", "label": "vServer: app 1", "note": "Docker Compose", "in": "za", "arrange": "row" }
  ],
  "nodes": [
    { "id": "staff", "icon": "smartphone", "family": "user", "label": "Clinic staff", "sub": "phone browser", "in": "users" },
    { "id": "web1", "icon": "app-window", "family": "compute", "label": "Web + API", "size": 36, "in": "app1" },
    { "id": "db1", "icon": "database", "family": "db", "label": "PostgreSQL primary", "sub": ["encrypted"], "in": "za" }
  ],
  "edges": [
    { "from": "staff", "to": "web1", "label": "HTTPS" },
    { "from": "db1", "to": "db2", "label": "replication", "style": "dashed" }
  ]
}
```

- **Arrange like the drawing you want.** `arrange` (on the spec and on each
  group) is `row` (left to right, the default) or `column` (top to bottom);
  `children` sets the order, else a group's services come first, then its
  groups. In a row, services alone align their tops, sibling frames get one
  height, and a lone service beside frames moves level with their first tiles.
  So: zones side by side in a row, each zone a column (server above database),
  a primary and its standby facing each other; users in a `plain` column on
  the left (a `plain` group arranges without a frame).
- **Landscape.** Aim for a figure wider than tall and about 1,100 to 1,250 px
  wide: it prints at page width with labels about 8 px high.
- **icons** follows the client's cloud: `aws` when `cloud: aws`, else `neutral`.
  A neutral figure may carry no AWS icon and no word "AWS" or "Amazon".
- **Group kinds**: `country`, `cloud`, `account`, `region`, `network`, `zone`,
  `subnet`, `server`, `device` (a user's PC or phone), `site` (an office
  network), `external` (outside the boundary), `panel` (any other grouping),
  `plain` (no frame); AWS adds `public-subnet`, `autoscaling`, `datacenter`.
  With `icons: aws` the frames take the official AWS group colours and badges
  (AWS Cloud, Region, VPC, subnets, EC2 instance contents).
- **An app with no cloud** still uses frames: `device` for each user's PC,
  `site` for the office network, `panel` for the app itself.
- **Nodes**: `icon` is a Lucide name (lucide.dev, version pinned in
  `references/build.md`) on a tile coloured by `family`: `compute`, `db`,
  `storage`, `net`, `ops`, `ai`, `msg`, `dev`, or `user` (plain ink icon, no
  tile). On an AWS figure use `aws:<ServiceName>` (e.g. `aws:AmazonRDS`,
  `aws:AWSFargate`) or `aws-res:<Resource>` (e.g. `aws-res:Users`) from the
  aws-icons package; `family` is then not needed. `sub` is one line or a list;
  `size` shrinks a tile (36 for containers).
- **Edges** run between services along channels (just outside and inside each
  frame, under each frame header, through the gaps between frames), by the
  shortest path that crosses no service, caption, frame header, label or other
  arrow, and goes around any frame that holds neither of its ends. They meet a
  tile at its side (three slots a side) or leave under its caption. `style: "dashed"`, `both: true`, `head: false`,
  `arrow: "back"` (the head points at `from`). `exit` and `entry` (N, E, S, W)
  pin the sides. A labelled arrow between two neighbours in a row widens the
  gap between them so its label fits.

The build refuses a figure whose labels overlap, whose text sits on a tile,
or whose arrow runs through a caption, a service, a frame header (title pads
included), another arrow's label or a frame that holds neither of its ends; any figure whose arrows would print
thinner than 1 px or with heads under 6.5 px, or that draws fewer links than
its source declares; a generated figure whose smallest label would print
under 7.5 px; a tall architecture figure that uses less than 80% of the page
width; and sibling zones or subnets that do not line up. Fix the spec:
rearrange rows and columns, shorten a label, or pin an arrow's sides.

## 2. Step flows

A numbered process (how a user does one job, the delivery steps) is a
```` ```steps ```` fence: one step a line, its title, a bar, then its detail.
It is drawn like the sent proposals: rounded boxes, orange numbered badges,
bold titles over grey detail, thick ink arrows between every pair of steps,
and an elbow from the last step of a row down to the first of the next.

````
```steps
caption: How a drafter makes one floorplan with the app
per-row: 3
highlight: 5
Open a job | Pick a recent job or start a new one
Add the scan | One top-down image per floor
```
````

## 3. Flows and sequences

Workflows and sequences are mermaid fences, drawn in the CES light theme:

````
```mermaid
%% caption: How a drafter makes one floorplan
flowchart LR
  a["Open a job"] --> b["Add the scan"]
```
````

Use mermaid for flows with branches and for sequences; a straight numbered
process is a ```` ```steps ```` figure. A left-to-right flow too wide to
print at 60% is turned to run top to bottom by the build. A figure that is neither (a chart, a
timeline) can be an SVG file: ```` ```figure ```` with `file:` and `caption:`
lines; it must pass the same overlap check.
