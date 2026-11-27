import {
  Button,
  Chip,
  Link,
  SearchBar,
  Stack,
  Table,
  type TableColumn,
  Tabs,
  Typography,
} from "@wildchild/design-system";
import { useState } from "react";
import { data, Link as RouterLink, useNavigate, useSearchParams } from "react-router";

import { NewTaskDialog } from "../components/new-task-dialog";
import { NotFound } from "../components/not-found";
import { isTaskListSlug } from "../lib/format";
import { services } from "../lib/services.server";
import { createTaskAction, type TaskListView, type TaskRowView, taskListView } from "../lib/task-lists.server";
import type { Route } from "./+types/task-list";

export function loader({ params, request }: Route.LoaderArgs) {
  const state = new URL(request.url).searchParams.get("state");
  const view = isTaskListSlug(params.list) ? taskListView(services, params.projectId, params.list, state) : undefined;
  return view ? { view } : data({ view: null }, { status: 404 });
}

export async function action({ params, request }: Route.ActionArgs) {
  if (!isTaskListSlug(params.list)) throw data(null, { status: 404 });
  return createTaskAction(services, params.projectId, params.list, await request.formData());
}

export function meta({ data }: Route.MetaArgs) {
  return [{ title: data?.view ? `${data.view.list.title} · ${data.view.project.title}` : "Not found" }];
}

function columnsFor(view: TaskListView): TableColumn<TaskRowView>[] {
  const columns: TableColumn<TaskRowView>[] = [
    {
      id: "title",
      header: "Title",
      cell: (row) => (
        <Link component={RouterLink} to={`/tasks/${row.id}`} variant="standalone">
          {row.title}
        </Link>
      ),
    },
    {
      id: "state",
      header: "State",
      cell: (row) => <Chip label={row.stateLabel} color={row.stateColor} size="small" variant="outlined" />,
    },
  ];
  if (view.list.kind === "chore") {
    columns.push(
      {
        id: "urgent",
        header: "Urgency",
        cell: (row) => (row.urgent ? <Chip label="Urgent" color="error" size="small" /> : "Normal"),
      },
      { id: "due", header: "Due", cell: (row) => row.due ?? "—" },
    );
  }
  columns.push({ id: "updated", header: "Updated", cell: (row) => row.updated });
  return columns;
}

export default function TaskList({ loaderData }: Route.ComponentProps) {
  const { view } = loaderData;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");

  if (!view) return <NotFound />;

  const filter = search.trim().toLowerCase();
  const matches = (row: TaskRowView) =>
    row.title.toLowerCase().includes(filter) ||
    row.stateLabel.toLowerCase().includes(filter) ||
    (view.list.kind === "chore" && (row.urgent ? "urgent" : "normal").includes(filter));
  const rows = filter ? view.rows.filter(matches) : view.rows;

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h1">{view.list.title}</Typography>
        <Button onClick={() => setDialogOpen(true)}>New {view.list.singular}</Button>
      </Stack>
      <Tabs
        ariaLabel="Filter by state"
        value={view.filter}
        options={view.filters}
        onChange={(value) => {
          const params = new URLSearchParams(window.location.search);
          params.set("state", value);
          void navigate(`?${params.toString()}`);
        }}
      />
      <SearchBar
        searchButtonLabel={`Search ${view.list.title.toLowerCase()}`}
        size="small"
        fullWidth
        value={search}
        placeholder={`Search ${view.list.title.toLowerCase()} by title or state`}
        onChange={(value) => {
          const params = new URLSearchParams(window.location.search);
          if (value) params.set("q", value);
          else params.delete("q");
          window.history.replaceState(null, "", `?${params.toString()}`);
          setSearch(value);
        }}
      />
      {filter && <Typography variant="body2" color="text.secondary">{`${rows.length} matching ${view.list.title.toLowerCase()}`}</Typography>}
      <Table
        rows={rows}
        columns={columnsFor(view)}
        getRowId={(row) => row.id}
        emptyState={
          filter ? `Nothing matches "${search.trim()}".` : `No ${view.list.title.toLowerCase()} here.`
        }
      />
      {dialogOpen && <NewTaskDialog projectId={view.project.id} slug={view.list.slug} doneWork={view.doneWork} onClose={() => setDialogOpen(false)} />}
    </Stack>
  );
}
