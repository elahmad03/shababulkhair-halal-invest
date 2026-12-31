"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RegisterUserForm } from "./RegisterUserForm";

interface RegisterUserDialogProps {
  trigger?: React.ReactNode;
}

export function RegisterUserDialog({ trigger }: RegisterUserDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" size="sm" className="rounded-lg">
            <UserPlus className="mr-1.5 h-4 w-4" />
            Register User
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Register New User</DialogTitle>
          <DialogDescription>
            Create a new member or committee account. Public self-registration is disabled.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <RegisterUserForm
            onCancel={() => setOpen(false)}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
