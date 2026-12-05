export const weapons = [
  { id: 'pistol', label: 'Walther PPQ', recoil: 0.009 },
  { id: 'ak', label: 'AK-47', recoil: 0.014 },
  { id: 'shotgun', label: 'Pump shotgun', recoil: 0.022 },
  { id: 'revolver', label: 'Revolver', recoil: 0.017 },
];

export function nextWeapon(previous, random = Math.random) {
  const available = weapons.filter((weapon) => weapon !== previous);
  return available[Math.floor(random() * available.length)];
}
