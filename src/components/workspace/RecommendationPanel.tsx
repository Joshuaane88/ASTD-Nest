"use client";

import { useRef, useState } from "react";
import { useWorkspace } from "@/lib/store/workspace-store";
import { streamRecommendation } from "@/lib/client/api";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { SparkleIcon } from "@/components/ui/icons";

export function RecommendationPanel() {
  const { state } = useWorkspace();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "streaming" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const canRecommend =
    state.commute !== null &&
    state.apartments.length > 0 &&
    status !== "streaming";

  async function run() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setText("");
    setError(null);
    setStatus("streaming");
    try {
      await streamRecommendation(
        state,
        (delta) => setText((prev) => prev + delta),
        controller.signal,
      );
      setStatus("idle");
    } catch (err) {
      if (controller.signal.aborted) return;
      setStatus("error");
      setError(err instanceof Error ? err.message : "Recommendation failed");
    }
  }

  return (
    <Card
      title="AI recommendation"
      subtitle="A friendly take on your tradeoffs"
      icon={<SparkleIcon className="h-5 w-5" />}
      action={
        <Button
          variant="primary"
          size="sm"
          disabled={!canRecommend}
          onClick={() => void run()}
        >
          {status === "streaming" ? "Thinking..." : "Explain tradeoffs"}
        </Button>
      }
    >
      {!state.commute ? (
        <EmptyState
          icon={<SparkleIcon className="h-6 w-6" />}
          title="Let's talk it through"
        >
          Calculate commutes first, then get a plain-English explanation of the
          tradeoffs.
        </EmptyState>
      ) : text.length === 0 && status !== "streaming" ? (
        <EmptyState
          icon={<SparkleIcon className="h-6 w-6" />}
          title="Ready to help you decide"
        >
          Ask the assistant to compare your candidates and recommend the best
          fit.
        </EmptyState>
      ) : (
        <div className="whitespace-pre-wrap text-sm leading-7 text-stone-700">
          {text}
          {status === "streaming" && (
            <span className="ml-0.5 inline-block h-4 w-2 animate-pulse rounded-sm bg-terracotta align-middle" />
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </Card>
  );
}
