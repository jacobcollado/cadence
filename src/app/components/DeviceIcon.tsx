import { IconBrandAndroid, IconBrandApple, IconDeviceLaptop } from "@tabler/icons-react";

// The marks that name a device, from Tabler like every other icon.

export type Device = "laptop" | "apple" | "android";

export function DeviceIcon({ device }: { device: Device }) {
  const Glyph = device === "apple" ? IconBrandApple : device === "android" ? IconBrandAndroid : IconDeviceLaptop;
  return <Glyph stroke={2} aria-hidden="true" />;
}
