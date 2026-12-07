import { useCallback, useState } from "react";
import { OrderAppDto } from "@boffmedia/shared";
import { AppsService } from "@/services/api/smartrotom/appsService";

// The dock moves the app as soon as it is dropped, so a quick save needs no
// notice; flashing "updating order" for a fraction of a second only reads as lag.
// The flag turns on only if the save is still running after this long.
const SLOW_SAVE_MS = 400;

// A write, so it runs only when the dock is rearranged. It used to sit on
// `useRotomRequest`, which fires its function once on mount: every SmartRotom
// open posted an empty `/apps/order` and got a 400 ("order must be an array").
export function useOrderApps() {
  const [isLoading, setIsLoading] = useState(false);

  const orderApps = useCallback(async (orderAppDto: OrderAppDto) => {
    const slow = setTimeout(() => setIsLoading(true), SLOW_SAVE_MS);
    try {
      return await AppsService.order(orderAppDto);
    } finally {
      clearTimeout(slow);
      setIsLoading(false);
    }
  }, []);

  return { orderApps, isLoading };
}
