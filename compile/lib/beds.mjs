// Changes to a test bed whose effect on the right answer is known without solving the case: the
// same bed under other addresses, the same bed listed in another order, and the same bed with one
// more registered fact. laws.mjs lowers one plan before and after each change and compares.
// Every bed here is 192.0.2.0/24 cut in two halves, as lib/tasks.mjs builds it.
import { ADDRESS } from './rebind.mjs';

const HALVES = [[1, 126], [129, 254]];
const host = (address) => Number(address.split('.')[3]);
const withHost = (address, n) => [...address.split('.').slice(0, 3), n].join('.');
const halfOf = (n) => HALVES.find(([low, high]) => n >= low && n <= high);

export const addressesOf = (bed) => [...new Set([...bed.devices.flatMap((device) => device.interfaces.map((iface) => iface.address)), ...bed.services.map((service) => service.ip)])];
const relabel = (bed, map) => ({
  ...bed,
  devices: bed.devices.map((device) => ({ ...device, interfaces: device.interfaces.map((iface) => ({ ...iface, address: map.get(iface.address) })) })),
  services: bed.services.map((service) => ({ ...service, ip: map.get(service.ip) })),
});
const unused = (bed, [low, high]) => {
  const taken = new Set(addressesOf(bed).map(host));
  const free = [];
  for (let n = low; n <= high; n++) if (!taken.has(n)) free.push(n);
  return free;
};

// Other addresses, same order: in each half the used host numbers move, lowest first, to the lowest
// unused ones. No address of the twin is an address of the original, and whichever of two addresses
// was the smaller still is.
export function twin(bed) {
  const all = addressesOf(bed);
  const map = new Map();
  for (const half of HALVES) {
    const free = unused(bed, half);
    all.filter((address) => halfOf(host(address)) === half).sort((a, b) => host(a) - host(b)).forEach((address, index) => map.set(address, withHost(address, free[index])));
  }
  return { bed: relabel(bed, map), map };
}

// Other addresses, opposite order: each host number is reflected inside its half.
export function mirror(bed) {
  const map = new Map(addressesOf(bed).map((address) => {
    const [low, high] = halfOf(host(address));
    return [address, withHost(address, low + high - host(address))];
  }));
  return { bed: relabel(bed, map), map };
}

// The same facts listed backwards.
export const listedBackwards = (bed) => ({ ...bed, devices: bed.devices.map((device) => ({ ...device, interfaces: [...device.interfaces].reverse() })).reverse(), services: [...bed.services].reverse() });

const prefixOf = (bed) => bed.devices[0].interfaces[0].prefix;
const example = (bed) => addressesOf(bed)[0];

// One more server that registers nothing. Its name sorts before every other device's.
export function withUnrelatedServer(bed) {
  const [n] = unused(bed, HALVES[1]);
  return { ...bed, devices: [...bed.devices, { name: 'aaa0', type: 'server', interfaces: [{ address: withHost(example(bed), n), prefix: prefixOf(bed) }] }] };
}

// One more interface on every server, in the front half, so lower than any address it had.
export function withInterfaceOnEveryServer(bed) {
  const free = unused(bed, HALVES[0]);
  let next = 0;
  return { ...bed, devices: bed.devices.map((device) => (device.type === 'server' ? { ...device, interfaces: [...device.interfaces, { address: withHost(example(bed), free[next++]), prefix: prefixOf(bed) }] } : device)) };
}

// One more registration of a service on a server that did not carry it. Null when no other server exists.
export function withSecondRegistration(bed, { proto, port }) {
  const carriers = new Set(bed.services.filter((service) => service.proto === proto && service.port === port).map((service) => service.host));
  const other = bed.devices.find((device) => device.type === 'server' && !carriers.has(device.name));
  return other ? { ...bed, services: [...bed.services, { host: other.name, ip: other.interfaces[0].address, proto, port }] } : null;
}

// A text with every address moved through a relabelling.
export const moved = (text, map) => text.replace(ADDRESS, (token) => map.get(token) ?? token);
