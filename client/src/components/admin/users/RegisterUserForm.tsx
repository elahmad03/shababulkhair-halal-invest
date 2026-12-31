"use client";

import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateUserMutation, type CreateUserResponse } from "@/store/modules/user";

type FormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: "MEMBER" | "COMMITTEE";
  isEmailVerified: boolean;
};

type FieldName = "firstName" | "lastName" | "email" | "phoneNumber" | "password";

const NAME_REGEX = /^[a-zA-Z\s'-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_VALUES: FormValues = {
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
  password: "",
  role: "MEMBER",
  isEmailVerified: false,
};

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;

  const pick = (charset: string) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return charset[buf[0] % charset.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

function validateField(name: FieldName, values: FormValues): string | undefined {
  const val = values[name].trim();
  switch (name) {
    case "firstName":
      if (!val) return "First name is required";
      if (val.length < 2) return "First name must be at least 2 characters";
      if (val.length > 50) return "First name cannot exceed 50 characters";
      if (!NAME_REGEX.test(val)) {
        return "First name can only contain letters, spaces, hyphens, or apostrophes";
      }
      return undefined;
    case "lastName":
      if (!val) return "Last name is required";
      if (val.length < 2) return "Last name must be at least 2 characters";
      if (val.length > 50) return "Last name cannot exceed 50 characters";
      if (!NAME_REGEX.test(val)) {
        return "Last name can only contain letters, spaces, hyphens, or apostrophes";
      }
      return undefined;
    case "email":
      if (!val) return "Email address is required";
      if (!EMAIL_REGEX.test(val)) return "Enter a valid email address";
      return undefined;
    case "phoneNumber":
      if (!val) return "Phone number is required";
      if (val.length < 7) return "Phone number must be at least 7 characters";
      if (val.length > 20) return "Phone number cannot exceed 20 characters";
      return undefined;
    case "password":
      if (!values.password) return "Initial password is required";
      if (values.password.length < 8) return "Password must be at least 8 characters";
      return undefined;
  }
}

interface RegisterUserFormProps {
  onCancel?: () => void;
  cancelLabel?: string;
  doneLabel?: string;
  onDone?: () => void;
}

export function RegisterUserForm({
  onCancel,
  cancelLabel = "Cancel",
  doneLabel = "Done",
  onDone,
}: RegisterUserFormProps) {
  const idPrefix = useId();
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<"password" | "credentials" | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    response: CreateUserResponse;
    password: string;
  } | null>(null);

  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [createUser, { isLoading }] = useCreateUserMutation();

  const resetForm = () => {
    setValues(INITIAL_VALUES);
    setErrors({});
    setTouched({});
    setShowPassword(false);
    setCopiedField(null);
    setServerError(null);
    setCreatedResult(null);
  };

  const handleChange = (name: FieldName, value: string) => {
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);
    setServerError(null);

    if (errors[name]) {
      const nextErr = validateField(name, nextValues);
      setErrors((prev) => {
        const updated = { ...prev };
        if (!nextErr) {
          delete updated[name];
        } else {
          updated[name] = nextErr;
        }
        return updated;
      });
    }
  };

  const handleBlur = (name: FieldName) => {
    if (!values[name] && !touched[name]) {
      return;
    }
    setTouched((prev) => ({ ...prev, [name]: true }));
    const err = validateField(name, values);
    setErrors((prev) => {
      const updated = { ...prev };
      if (err) {
        updated[name] = err;
      } else {
        delete updated[name];
      }
      return updated;
    });
  };

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword(12);
    setValues((prev) => ({ ...prev, password: generated }));
    setShowPassword(true);
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated.password;
      return updated;
    });
  };

  const copyText = async (text: string, label: "password" | "credentials") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const fieldOrder: FieldName[] = [
      "firstName",
      "lastName",
      "email",
      "phoneNumber",
      "password",
    ];
    const nextErrors: Partial<Record<FieldName, string>> = {};
    for (const field of fieldOrder) {
      const err = validateField(field, values);
      if (err) {
        nextErrors[field] = err;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setTouched({
        firstName: true,
        lastName: true,
        email: true,
        phoneNumber: true,
        password: true,
      });

      const refMap: Record<FieldName, React.RefObject<HTMLInputElement | null>> = {
        firstName: firstNameRef,
        lastName: lastNameRef,
        email: emailRef,
        phoneNumber: phoneRef,
        password: passwordRef,
      };
      const firstInvalid = fieldOrder.find((f) => Boolean(nextErrors[f]));
      if (firstInvalid) {
        refMap[firstInvalid].current?.focus();
      }
      return;
    }

    try {
      const res = await createUser({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim().toLowerCase(),
        phoneNumber: values.phoneNumber.trim(),
        password: values.password,
        role: values.role,
        isEmailVerified: values.isEmailVerified,
      }).unwrap();

      toast.success(res.message || "User registered successfully");
      setCreatedResult({ response: res, password: values.password });
    } catch (err: unknown) {
      const apiErr = err as {
        data?: {
          message?: string;
          errors?: Record<string, string[]>;
        };
      };
      const fieldErrors = apiErr?.data?.errors;
      if (fieldErrors && typeof fieldErrors === "object") {
        const mapped: Partial<Record<FieldName, string>> = {};
        for (const field of fieldOrder) {
          const msg = fieldErrors[field]?.[0];
          if (msg) mapped[field] = msg;
        }
        if (Object.keys(mapped).length > 0) {
          setErrors((prev) => ({ ...prev, ...mapped }));
        }
      }
      setServerError(apiErr?.data?.message || "Failed to register user. Please try again.");
    }
  };

  if (createdResult) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">User Registered</h3>
            <p className="text-xs text-muted-foreground">{createdResult.response.message}</p>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Name</span>
            <span className="font-medium text-foreground">
              {createdResult.response.user.firstName} {createdResult.response.user.lastName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Email</span>
            <span className="font-mono text-xs text-foreground">
              {createdResult.response.user.email}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Role</span>
            <span className="font-medium text-foreground">
              {createdResult.response.user.role}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Initial Password</span>
            <span className="font-mono text-xs text-foreground">
              {createdResult.password}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Email Verification</span>
            <span className="font-medium text-foreground">
              {createdResult.response.user.isEmailVerified
                ? "Verified"
                : "Pending OTP on first sign-in"}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2 w-full rounded-lg"
            onClick={() =>
              copyText(
                `Email: ${createdResult.response.user.email}\nPassword: ${createdResult.password}`,
                "credentials"
              )
            }
          >
            {copiedField === "credentials" ? (
              <>
                <Check className="mr-1.5 h-4 w-4 text-primary" />
                Credentials Copied
              </>
            ) : (
              <>
                <Copy className="mr-1.5 h-4 w-4" />
                Copy Login Credentials
              </>
            )}
          </Button>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            className="rounded-lg"
            onClick={resetForm}
          >
            Register Another
          </Button>
          {onDone && (
            <Button type="button" className="rounded-lg" onClick={onDone}>
              {doneLabel}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {serverError && (
        <Alert
          variant="destructive"
          role="alert"
          className="border-destructive/30 bg-destructive/10"
        >
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-firstName`}>
              First Name <span aria-hidden="true">*</span>
            </Label>
            <Input
              ref={firstNameRef}
              id={`${idPrefix}-firstName`}
              name="firstName"
              type="text"
              required
              autoComplete="given-name"
              value={values.firstName}
              onChange={(e) => handleChange("firstName", e.target.value)}
              onBlur={() => handleBlur("firstName")}
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? `${idPrefix}-firstName-err` : undefined}
              disabled={isLoading}
              className="rounded-lg"
            />
            {errors.firstName && (
              <p
                id={`${idPrefix}-firstName-err`}
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.firstName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-lastName`}>
              Last Name <span aria-hidden="true">*</span>
            </Label>
            <Input
              ref={lastNameRef}
              id={`${idPrefix}-lastName`}
              name="lastName"
              type="text"
              required
              autoComplete="family-name"
              value={values.lastName}
              onChange={(e) => handleChange("lastName", e.target.value)}
              onBlur={() => handleBlur("lastName")}
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? `${idPrefix}-lastName-err` : undefined}
              disabled={isLoading}
              className="rounded-lg"
            />
            {errors.lastName && (
              <p
                id={`${idPrefix}-lastName-err`}
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.lastName}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-email`}>
            Email Address <span aria-hidden="true">*</span>
          </Label>
          <Input
            ref={emailRef}
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            required
            autoComplete="email"
            spellCheck={false}
            autoCapitalize="none"
            value={values.email}
            onChange={(e) => handleChange("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? `${idPrefix}-email-err` : undefined}
            disabled={isLoading}
            className="rounded-lg"
          />
          {errors.email && (
            <p
              id={`${idPrefix}-email-err`}
              role="alert"
              className="text-xs text-destructive"
            >
              {errors.email}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-phone`}>
              Phone Number <span aria-hidden="true">*</span>
            </Label>
            <Input
              ref={phoneRef}
              id={`${idPrefix}-phone`}
              name="phoneNumber"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              value={values.phoneNumber}
              onChange={(e) => handleChange("phoneNumber", e.target.value)}
              onBlur={() => handleBlur("phoneNumber")}
              aria-invalid={Boolean(errors.phoneNumber)}
              aria-describedby={errors.phoneNumber ? `${idPrefix}-phone-err` : undefined}
              disabled={isLoading}
              className="rounded-lg"
            />
            {errors.phoneNumber && (
              <p
                id={`${idPrefix}-phone-err`}
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.phoneNumber}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-role`}>Account Role</Label>
            <Select
              value={values.role}
              onValueChange={(val: "MEMBER" | "COMMITTEE") =>
                setValues((prev) => ({ ...prev, role: val }))
              }
              disabled={isLoading}
            >
              <SelectTrigger id={`${idPrefix}-role`} className="w-full rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MEMBER">Member (Investor)</SelectItem>
                <SelectItem value="COMMITTEE">Committee Member</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`${idPrefix}-password`}>
              Initial Password <span aria-hidden="true">*</span>
            </Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleGeneratePassword}
              disabled={isLoading}
              className="h-7 px-2 text-xs text-primary"
            >
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
              Generate
            </Button>
          </div>
          <div className="relative flex items-center gap-1.5">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={passwordRef}
                id={`${idPrefix}-password`}
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={values.password}
                onChange={(e) => handleChange("password", e.target.value)}
                onBlur={() => handleBlur("password")}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={`${idPrefix}-password-help${errors.password ? ` ${idPrefix}-password-err` : ""}`}
                disabled={isLoading}
                className="rounded-lg pl-9 pr-10 font-mono text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                disabled={isLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {values.password && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Copy password"
                onClick={() => copyText(values.password, "password")}
                className="shrink-0 rounded-lg"
              >
                {copiedField === "password" ? (
                  <Check className="h-4 w-4 text-primary" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
          <p id={`${idPrefix}-password-help`} className="text-xs text-muted-foreground">
            Minimum 8 characters. The user can change this anytime via Forgot Password.
          </p>
          {errors.password && (
            <p
              id={`${idPrefix}-password-err`}
              role="alert"
              className="text-xs text-destructive"
            >
              {errors.password}
            </p>
          )}
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
          <Checkbox
            id={`${idPrefix}-verified`}
            checked={values.isEmailVerified}
            onCheckedChange={(checked) =>
              setValues((prev) => ({
                ...prev,
                isEmailVerified: Boolean(checked),
              }))
            }
            disabled={isLoading}
            className="mt-0.5"
          />
          <div className="space-y-1">
            <Label
              htmlFor={`${idPrefix}-verified`}
              className="cursor-pointer text-sm font-medium text-foreground"
            >
              Mark email as verified immediately
            </Label>
            <p className="text-xs text-muted-foreground">
              Leave unchecked to send a 6-digit verification OTP to the user&apos;s email.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
              className="rounded-lg"
            >
              {cancelLabel}
            </Button>
          )}
          <Button type="submit" disabled={isLoading} className="rounded-lg">
            {isLoading ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                Registering...
              </>
            ) : (
              <>
                <UserPlus className="mr-1.5 h-4 w-4" />
                Register User
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
