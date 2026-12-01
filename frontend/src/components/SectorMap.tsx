import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import type { Sector } from "../api";
import { crore, titleCase, whole } from "../format";
import { GOLD, NAVY_RAMP, px } from "../theme";

/** Colour for a position between 0 and 1: darker means more expensive. */
function colour(share: number) {
  const position = Math.min(Math.max(share, 0), 1) * (NAVY_RAMP.length - 1);
  const index = Math.min(Math.floor(position), NAVY_RAMP.length - 2);
  const mix = position - index;
  const channel = (hex: string, offset: number) => parseInt(hex.slice(offset, offset + 2), 16);
  const blend = [1, 3, 5].map((offset) =>
    Math.round(channel(NAVY_RAMP[index], offset) * (1 - mix) + channel(NAVY_RAMP[index + 1], offset) * mix),
  );
  return `rgb(${blend.join(",")})`;
}

interface Props {
  sectors: Sector[];
  selected: string | null;
  onSelect: (sector: string) => void;
}

export default function SectorMap({ sectors, selected, onSelect }: Props) {
  const prices = sectors.map((item) => item.price_per_sqft);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const mean = (key: "latitude" | "longitude") =>
    sectors.reduce((total, item) => total + item[key], 0) / sectors.length;

  return (
    <>
      <div className="border-line relative isolate overflow-hidden rounded-lg border">
        <MapContainer
          center={[mean("latitude"), mean("longitude")]}
          zoom={12}
          className="h-[26.25rem] w-full lg:h-[32.5rem]"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {sectors.map((item) => {
            const active = item.sector === selected;
            return (
              <CircleMarker
                key={item.sector}
                center={[item.latitude, item.longitude]}
                radius={px(active ? 13 : 8)}
                pathOptions={{
                  color: active ? GOLD : "#ffffff",
                  weight: active ? 4 : 2,
                  fillColor: colour((item.price_per_sqft - min) / (max - min || 1)),
                  fillOpacity: 0.95,
                }}
                eventHandlers={{
                  click: () => onSelect(item.sector),
                  mouseover: (event) => event.target.setStyle({ weight: 4 }),
                  mouseout: (event) => event.target.setStyle({ weight: active ? 4 : 2 }),
                }}
              >
                <Tooltip>{titleCase(item.sector)}</Tooltip>
                <Popup>
                  <p className="!m-0 !mb-2 text-sm font-semibold">{titleCase(item.sector)}</p>
                  <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-xs">
                    <dt className="text-muted">Average price</dt>
                    <dd className="text-right font-semibold tabular-nums">{crore(item.price)}</dd>
                    <dt className="text-muted">Price per sqft</dt>
                    <dd className="text-right font-semibold tabular-nums">₹{whole(item.price_per_sqft)}</dd>
                    <dt className="text-muted">Built-up area</dt>
                    <dd className="text-right font-semibold tabular-nums">{whole(item.built_up_area)} sqft</dd>
                  </dl>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      <div className="text-muted mt-3 flex flex-wrap items-center gap-3 text-xs">
        <span className="text-ink font-medium">Average price per sqft</span>
        <span className="tabular-nums">₹{whole(min)}</span>
        <span
          aria-hidden
          className="h-2.5 w-40 rounded-full"
          style={{ background: `linear-gradient(to right, ${NAVY_RAMP.join(",")})` }}
        />
        <span className="tabular-nums">₹{whole(max)}</span>
      </div>
    </>
  );
}
