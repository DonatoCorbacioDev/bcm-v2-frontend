"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Sparkles, Loader2, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { semanticSearchService } from "@/services/semanticSearch.service";

type SearchResult = Awaited<ReturnType<typeof semanticSearchService.search>>[number];

/** What a finished search shows: an error, no match, or the documents found. */
function SearchOutcome({
  failed,
  results,
  onOpen,
}: Readonly<{ failed: boolean; results: SearchResult[]; onOpen: (contractId: string) => void }>) {
  if (failed) {
    // Not "no match": the search didn't run, so it says nothing about the documents.
    return (
      <p role="alert" className="text-sm text-destructive">
        La ricerca non è riuscita: riprova tra poco.
      </p>
    );
  }
  if (results.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nessun documento indicizzato corrisponde alla ricerca.
      </p>
    );
  }
  return (
    <>
      {results.map((r) => (
        <button
          key={r.documentId}
          type="button"
          onClick={() => onOpen(r.contractId)}
          className="w-full flex items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted transition-colors"
        >
          <FileText className="h-4 w-4 flex-none text-muted-foreground" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {r.contractNumber} · {r.customerName}
            </p>
            <p className="text-xs text-muted-foreground truncate">{r.fileName}</p>
          </div>
          <span className="flex-none text-xs font-mono text-muted-foreground tabular-nums">
            {Math.round(r.score * 100)}%
          </span>
        </button>
      ))}
    </>
  );
}

/** Searches contract documents by meaning, not exact keywords — only
 * documents someone has run "Analizza con AI" on are indexed (see
 * DocumentsTab). Results are similarity, not exact matches: shown as a
 * percentage, not a guarantee. */
export function SemanticSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  const searchMutation = useMutation({
    mutationFn: semanticSearchService.search,
  });

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!query.trim()) return;
    setExpanded(true);
    searchMutation.mutate(query);
  };

  const results = searchMutation.data ?? [];

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-1.5 mb-2">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">Ricerca AI nei documenti</span>
        </div>
        <form method="post" onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca nei documenti per significato, es. «penale per ritardo nella consegna»"
              className="pl-9"
              aria-label="Ricerca semantica nei documenti contrattuali"
            />
          </div>
          <Button type="submit" disabled={searchMutation.isPending || !query.trim()}>
            {searchMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              "Cerca"
            )}
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          Cerca per significato, non per parole esatte, tra i documenti già analizzati con l&apos;AI.
          Di ogni documento considera solo le prime pagine.
        </p>

        {expanded && !searchMutation.isPending && (
          <div className="mt-4 space-y-2">
            <SearchOutcome
              failed={searchMutation.isError}
              results={results}
              onOpen={(contractId) => router.push(`/contracts/${contractId}`)}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
