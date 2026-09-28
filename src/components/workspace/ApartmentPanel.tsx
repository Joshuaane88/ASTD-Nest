"use client";

import { useState } from "react";
import { newId, useWorkspace } from "@/lib/store/workspace-store";
import type { PlaceRef } from "@/lib/types";
import { AddressAutocomplete } from "@/components/inputs/AddressAutocomplete";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  cx,
} from "@/components/ui/primitives";
import { HouseIcon, PlusIcon } from "@/components/ui/icons";

export function ApartmentPanel() {
  const { state, dispatch } = useWorkspace();
  const { apartments, selectedApartmentId, costSettings } = state;

  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [rent, setRent] = useState("");
  const [notes, setNotes] = useState("");
  const [address, setAddress] = useState<PlaceRef | null>(null);

  const canAdd = label.trim().length > 0 && address !== null;

  function reset() {
    setLabel("");
    setRent("");
    setNotes("");
    setAddress(null);
  }

  function add() {
    if (!canAdd || !address) return;
    dispatch({
      type: "ADD_APARTMENT",
      payload: {
        id: newId(),
        label: label.trim(),
        address,
        rent: Number(rent) || 0,
        notes: notes.trim() || undefined,
      },
    });
    reset();
  }

  return (
    <Card
      title="Apartments"
      subtitle="Candidates you're comparing"
      icon={<HouseIcon className="h-5 w-5" />}
      action={apartments.length > 0 ? <Badge>{apartments.length}</Badge> : null}
    >
      <div className="flex flex-col gap-3">
        {apartments.length === 0 && !open ? (
          <EmptyState
            icon={<HouseIcon className="h-6 w-6" />}
            title="No apartments yet"
          >
            Add your first candidate to start comparing homes side by side.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-2">
            {apartments.map((a) => {
              const selected = a.id === selectedApartmentId;
              return (
                <li key={a.id}>
                  <div
                    className={cx(
                      "flex items-center gap-3 rounded-2xl p-3 ring-1 transition",
                      selected
                        ? "bg-terracotta-soft/60 ring-terracotta/40"
                        : "bg-white ring-stone-200 hover:ring-stone-300",
                    )}
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() =>
                        dispatch({
                          type: "SELECT_APARTMENT",
                          payload: { id: a.id },
                        })
                      }
                    >
                      <span className="block truncate font-medium text-stone-800">
                        {a.label}
                      </span>
                      <span className="block truncate text-xs text-stone-500">
                        {a.address.formattedAddress}
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-stone-600">
                        {costSettings.currency} {a.rent.toLocaleString()}/mo
                      </span>
                    </button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        dispatch({
                          type: "REMOVE_APARTMENT",
                          payload: { id: a.id },
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {open ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-cream-soft/70 p-4">
            <Field label="Label">
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Riverside 2BR"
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
              <Field label={`Rent (${costSettings.currency}/mo)`}>
                <Input
                  type="number"
                  min={0}
                  value={rent}
                  onChange={(e) => setRent(e.target.value)}
                  placeholder="2000"
                />
              </Field>
              <Field label="Notes">
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="optional"
                />
              </Field>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="primary" disabled={!canAdd} onClick={add}>
                Add apartment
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
            Add apartment
          </Button>
        )}
      </div>
    </Card>
  );
}
