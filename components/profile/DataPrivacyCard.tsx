/*
 * Copyright (c) 2025 Donato Corbacio. All rights reserved.
 * Licensed under the terms of the LICENSE file at the repository root.
 */

import Link from "next/link";
import { ShieldCheck, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const PRIVACY_CONTACT_EMAIL = "donatocorbacio92@gmail.com";

interface DataPrivacyCardProps {
  /** An administrator exports and closes the organization's account from Organizzazione. */
  readonly isAdmin: boolean;
}

/**
 * The data subject's rights, as the privacy policy (section 6) states them: they
 * are exercised towards the organization, the controller. Its administrator
 * exports everything and closes the account from the Organization page; anyone
 * else asks their administrator, with BCM's address as the fallback.
 */
export default function DataPrivacyCard({ isAdmin }: DataPrivacyCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          Dati personali e privacy
        </CardTitle>
        <CardDescription>
          Come trattiamo i tuoi dati e come esercitare i tuoi diritti: vedi l&apos;
          <Link
            href="/privacy"
            className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary"
          >
            informativa privacy completa
          </Link>
          .
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isAdmin ? (
          <>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/organization#esportazione">
                  <Download className="h-4 w-4 mr-2" aria-hidden="true" />
                  Esporta i dati
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/organization#cancellazione" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4 mr-2" aria-hidden="true" />
                  Cancella organizzazione
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Esportazione e cancellazione riguardano tutta l&apos;organizzazione e si fanno dalla pagina Organizzazione.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Per avere una copia dei tuoi dati o farli cancellare, chiedi all&apos;amministratore della tua
            organizzazione. Se non ti risponde, scrivi a{" "}
            <a
              href={`mailto:${PRIVACY_CONTACT_EMAIL}?subject=${encodeURIComponent("Richiesta sui miei dati - BCM")}`}
              className="text-primary underline underline-offset-2 decoration-primary/40 hover:decoration-primary"
            >
              {PRIVACY_CONTACT_EMAIL}
            </a>{" "}
            indicando la tua organizzazione.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
