"use client";

import { useState } from "react";
import { newId, useWorkspace } from "@/lib/store/workspace-store";
import {
  DESTINATION_CATEGORIES,
  type DestinationCategory,
  type PlaceRef,
} from "@/lib/types";
import { AddressAutocomplete } from "@/components/inputs/AddressAutocomplete";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Select,
} from "@/components/ui/primitives";
import { PinIcon, PlusIcon } from "@/components/ui/icons";

export function DestinationPanel() {
  const { state, dispatch } = useWorkspace();
  const { destinations } = state;

  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<DestinationCategory>("work");
  const [tripsPerWeek, setTripsPerWeek] = useState("5");
  const [address, setAddress] = useState<PlaceRef | null>(null);

  const canAdd = label.trim().length > 0 && address !== null;

  function reset() {
    setLabel("");
    setCategory("work");
    setTripsPerWeek("5");
    setAddress(null);
  }

  function add() {
    if (!canAdd || !address) return;
    dispatch({
      type: "ADD_DESTINATION",
      payload: {
        id: newId(),
        label: label.trim(),
        address,
        category,
        tripsPerWeek: Math.max(1, Number(tripsPerWeek) || 1),
      },
    });
    reset();
  }

  return (
    <Card
      title="Destinations"
      subtitle="Places you visit regularly"
      icon={<PinIcon className="h-5 w-5" />}
      action={
        destinations.length > 0 ? (
          <Badge tone="neutral">{destinations.length}</Badge>
        ) : null
      }
    >
      <div className="flex flex-col gap-3">
        {destinations.length === 0 && !open ? (
          <EmptyState
            icon={<PinIcon className="h-6 w-6" />}
            title="No destinations yet"
          >
            Add the spots you head to often - work, gym, grocery, school.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-2">
            {destinations.map((d) => (
              <li
                key={d.id}
                className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200"
              >
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-stone-800">
                    {d.label}
                  </span>
                  <span className="block truncate text-xs text-stone-500">
                    {d.address.formattedAddress}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-stone-500">
                    <Badge tone="neutral">{d.category}</Badge>
                    {d.tripsPerWeek}x/week
                  </span>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    dispatch({
                      type: "REMOVE_DESTINATION",
                      payload: { id: d.id },
                    })
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}

        {open ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-cream-soft/70 p-4">
            <Field label="Label">
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Office"
              />
            </Field>
            <Field label="Address">
              {address ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-stone-200">
                  <span className="truncate text-stone-700">
                    {address.formattedAddress}
                  </span>
                  <button
                    type="button"
                    className="shrink-0 text-xs font-medium text-terracotta hover:underline"
                    onClick={() => setAddress(null)}
                  >
                    change
                  </button>
                </div>
              ) : (
                <AddressAutocomplete onSelect={setAddress} />
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                <Select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as DestinationCategory)
                  }
                >
                  {DESTINATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Round trips / week">
                <Input
                  type="number"
                  min={1}
                  value={tripsPerWeek}
                  onChange={(e) => setTripsPerWeek(e.target.value)}
                />
              </Field>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="primary" disabled={!canAdd} onClick={add}>
                Add destination
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  reset();
                  setOpen(false);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => setOpen(true)}
          >
            <PlusIcon className="h-4 w-4" />
            Add destination
          </Button>
        )}
      </div>
    </Card>
  );
}
