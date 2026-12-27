import { getMenuPayload } from "@/lib/server/menu";
import { OrderClient } from "./OrderClient";

export const revalidate = 60;

export default async function OrderPage() {
  const initialMenu = await getMenuPayload({ includeHidden: false });
  return <OrderClient initialMenu={initialMenu} />;
}
