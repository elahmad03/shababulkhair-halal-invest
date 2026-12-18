import { redirect } from "next/navigation";

export default function WalletWithdrawRedirectPage() {
  redirect("/user/wallet?action=withdraw");
}
