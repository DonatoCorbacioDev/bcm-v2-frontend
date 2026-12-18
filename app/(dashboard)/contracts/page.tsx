"use client";

/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */
import { InvoiceBatchDialog } from "@/components/invoices/InvoiceBatchDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import ContractTable from "@/components/contracts/ContractTable";
import ContractForm from "@/components/contracts/ContractForm";
import ContractImportDialog from "@/components/contracts/ContractImportDialog";
import { SemanticSearchBar } from "@/components/contracts/SemanticSearchBar";
import { SHOW_EXPERIMENTAL_AI } from "@/lib/featureFlags";
import { MissingPrerequisiteBanner } from "@/components/shared/MissingPrerequisiteBanner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  keepOpenOnOutsideClick,
} from "@/components/ui/dialog";
import type { Contract } from "@/types";
import { contractsService } from "@/services/contracts.service";
import { useAuthStore } from "@/store/authStore";
import { useBusinessAreas } from "@/hooks/useBusinessAreas";
import { useManagers } from "@/hooks/useManagers";
import { useCounterparties } from "@/hooks/useCounterparties";
import { toast } from "sonner";
import { ChevronDown, Download, FileSpreadsheet, FileText, Upload, Receipt } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logError } from "@/lib/logError";

type MissingPrerequisiteFlags = {
  missingAreas: boolean;
  missingManagers: boolean;
  missingCounterparties: boolean;
};

const PREREQUISITE_ITEMS = [
  { flag: "missingAreas", label: "un reparto", action: { label: "Crea un reparto", href: "/business-areas" } },
  { flag: "missingManagers", label: "un responsabile", action: { label: "Crea un responsabile", href: "/managers" } },
  { flag: "missingCounterparties", label: "una controparte", action: { label: "Crea una controparte", href: "/counterparties" } },
] as const;

/**
 * Consolidates the three independent "missing prerequisite" flags into the
 * banner's message/actions, kept out of the page component so its own
 * cognitive complexity stays low.
 */
function buildPrerequisiteInfo(flags: MissingPrerequisiteFlags, isAdmin: boolean) {
  const missingItems = PREREQUISITE_ITEMS.filter((item) => flags[item.flag]);
  const missingLabels = missingItems.map((item) => item.label);
  const contactSuffix = isAdmin ? "" : " Contatta un amministratore.";
  const message = `Per creare un contratto serve prima ${missingLabels.join(" e ")}.${contactSuffix}`;
  const actions = isAdmin ? missingItems.map((item) => item.action) : [];
  return { message, actions };
}

const EXPORT_CONFIG = {
  excel: {
    extension: "xlsx",
    label: "Excel",
    exportFn: () => contractsService.exportExcel(),
    errorMessage: "Esportazione del file Excel non riuscita",
  },
  pdf: {
    extension: "pdf",
    label: "PDF",
    exportFn: () => contractsService.exportPdf(),
    errorMessage: "Esportazione del file PDF non riuscita",
  },
} as const;

/** Triggers a browser download for the exported blob — shared by the Excel/PDF buttons. */
async function exportContracts(kind: keyof typeof EXPORT_CONFIG) {
  const config = EXPORT_CONFIG[kind];
  const blob = await config.exportFn();
  const url = globalThis.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `contracts_${new Date().toISOString().split("T")[0]}.${config.extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  globalThis.URL.revokeObjectURL(url);
  toast.success(`${config.label} esportato`);
}

function ContractsPageContent() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "ADMIN";
  const searchParams = useSearchParams();
  const initialSearchQuery = searchParams.get("q") ?? "";

  const businessAreasQuery = useBusinessAreas();
  const managersQuery = useManagers();
  const counterpartiesQuery = useCounterparties();
  const missingAreas = businessAreasQuery.isSuccess && businessAreasQuery.data.length === 0;
  const missingManagers = managersQuery.isSuccess && managersQuery.data.length === 0;
  const missingCounterparties = counterpartiesQuery.isSuccess && counterpartiesQuery.data.length === 0;
  const hasMissingPrerequisite = missingAreas || missingManagers || missingCounterparties;

  const [formDialog, setFormDialog] = useState<{
    open: boolean;
    contract: Contract | null;
  }>({ open: false, contract: null });

  const [invoiceBatchOpen, setInvoiceBatchOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);

  const [isExporting, setIsExporting] = useState(false);

  const handleCreateClick = () => {
    setFormDialog({ open: true, contract: null });
  };

  // "Crea primo contratto" at the end of onboarding links here with ?new=1:
  // open the form straight away, once what it needs has loaded (the same
  // condition that enables "+ Nuovo contratto"), then drop the parameter so
  // a reload doesn't open it again.
  const router = useRouter();
  const [linkHandled, setLinkHandled] = useState(false);
  const wantsNewContract = searchParams.get("new") === "1";
  // "Importa da Excel" in the Home's first steps: the import dialog opens
  // straight away; closing it drops the parameter.
  const importFromLink = isAdmin && searchParams.get("import") === "1";
  // Fresh, not only loaded: the onboarding has just created the area, the
  // manager and the counterparty, and the empty lists cached before it would
  // otherwise decide "something is missing" before the new ones arrive.
  const isFresh = (query: { isSuccess: boolean; isFetching?: boolean }) => query.isSuccess && !query.isFetching;
  const prerequisitesLoaded = isFresh(businessAreasQuery) && isFresh(managersQuery) && isFresh(counterpartiesQuery);
  // Decided while rendering, once: an effect would first paint the page without the form.
  if (wantsNewContract && !linkHandled && prerequisitesLoaded) {
    setLinkHandled(true);
    if (isAdmin && !hasMissingPrerequisite) setFormDialog({ open: true, contract: null });
  }
  useEffect(() => {
    if (linkHandled) router.replace("/contracts");
  }, [linkHandled, router]);

  const { message: prerequisiteMessage, actions: prerequisiteActions } = buildPrerequisiteInfo(
    { missingAreas, missingManagers, missingCounterparties },
    isAdmin
  );

  const handleEditClick = (contract: Contract) => {
    setFormDialog({ open: true, contract });
  };

  const handleCloseForm = () => {
    setFormDialog({ open: false, contract: null });
  };

  const handleExport = async (kind: keyof typeof EXPORT_CONFIG) => {
    setIsExporting(true);
    try {
      await exportContracts(kind);
    } catch (error) {
      toast.error(EXPORT_CONFIG[kind].errorMessage);
      logError(`Export ${kind} error:`, error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contratti"
        description="Tutti i contratti con fornitori e clienti: cerca, filtra, apri o aggiungine uno nuovo."
        actions={
            <div className="flex gap-2">
          {/* One "Esporta" menu instead of two buttons: exporting is occasional,
              it shouldn't compete with creating a contract. */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={isExporting} className="hidden sm:flex">
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                {isExporting ? "Esportazione..." : "Esporta"}
                <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => handleExport("excel")}>
                <FileSpreadsheet className="mr-2 h-4 w-4" aria-hidden="true" />
                Excel
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleExport("pdf")}>
                <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {/* The month's supplier invoices at once: everyone, each in their own contracts. */}
          <Button variant="outline" onClick={() => setInvoiceBatchOpen(true)}>
            <Receipt className="mr-2 h-4 w-4" aria-hidden="true" />
            Carica fatture
          </Button>
          {/* Shown to everyone, so a manager (and the public demo) sees how
              contracts get in; only an administrator can use them. */}
          <Button
            variant="outline"
            onClick={() => setImportDialogOpen(true)}
            className="hidden sm:flex"
            disabled={!isAdmin}
            aria-describedby={isAdmin ? undefined : "contracts-admin-only"}
          >
            <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
            Importa
          </Button>
          <Button
            onClick={handleCreateClick}
            disabled={!isAdmin || hasMissingPrerequisite}
            aria-describedby={isAdmin ? undefined : "contracts-admin-only"}
          >
            + Nuovo contratto
          </Button>
        </div>
        }
      />

      <InvoiceBatchDialog open={invoiceBatchOpen} onOpenChange={setInvoiceBatchOpen} />

      {!isAdmin && (
        <p id="contracts-admin-only" className="-mt-2 text-sm text-muted-foreground sm:text-right">
          Solo l&apos;amministratore dell&apos;organizzazione può importare i contratti da Excel o crearne di nuovi.
        </p>
      )}

      {hasMissingPrerequisite && (
        <MissingPrerequisiteBanner message={prerequisiteMessage} actions={prerequisiteActions} />
      )}

      {SHOW_EXPERIMENTAL_AI && <SemanticSearchBar />}

      <ContractTable onEditClick={handleEditClick} initialSearchQuery={initialSearchQuery} />

      {isAdmin && (
        <ContractImportDialog
          open={importDialogOpen || importFromLink}
          onOpenChange={(open) => {
            setImportDialogOpen(open);
            if (!open && importFromLink) router.replace("/contracts");
          }}
        />
      )}

      <Dialog open={formDialog.open} onOpenChange={(open) => !open && handleCloseForm()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onInteractOutside={keepOpenOnOutsideClick}>
          <DialogHeader>
            <DialogTitle>
              {formDialog.contract ? "Modifica contratto" : "Crea nuovo contratto"}
            </DialogTitle>
          </DialogHeader>
          <ContractForm
            contract={formDialog.contract}
            onClose={handleCloseForm}
            onSuccess={() => { }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ContractsPage() {
  return (
    <Suspense>
      <ContractsPageContent />
    </Suspense>
  );
}