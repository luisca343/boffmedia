import { redirect } from "next/navigation";

// The calendar is now a view of Movimientos; the old address keeps working.
export default function Calendario() {
  redirect("/smartrotom/starbank/transacciones?view=cal");
}
