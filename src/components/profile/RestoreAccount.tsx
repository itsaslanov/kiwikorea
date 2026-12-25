"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { DELETE_COPY as T } from "@/constants/profile";
import { restoreMyAccount } from "@/lib/account/actions";
import { authClient } from "@/lib/auth-client";
import { disconnectRealtime } from "@/lib/realtime/client";

// Restore screen buttons: "Restore my account" (Primary) · "Log out" (Tonal).
export function RestoreAccount() {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button
        fullWidth
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await restoreMyAccount(); // redirects on success
            if (res && !res.ok) setError(res.error);
          })
        }
      >
        {pending ? T.restoring : T.restore}
      </Button>
      <Button
        variant="tonal"
        fullWidth
        disabled={pending}
        onClick={async () => {
          await authClient.signOut();
          disconnectRealtime();
          router.push("/");
          router.refresh();
        }}
      >
        {T.logOut}
      </Button>
      {error && <p className="type-body-s text-danger">{error}</p>}
    </>
  );
}
