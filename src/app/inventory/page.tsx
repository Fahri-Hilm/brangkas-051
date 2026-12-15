import { redirect } from "next/navigation";

// Inventory/arsenal tidak lagi ditampilkan di web — cek SS brangkas di Discord.
// Data tidak dihapus; arsip bendahara tetap di /dashboard/inventory.
export default function InventoryPage() {
  redirect("/contributions");
}
