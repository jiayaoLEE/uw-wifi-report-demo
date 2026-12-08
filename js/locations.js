// Places that get a QR code. The id goes in the QR link (?loc=KNE-120).
export const LOCATIONS = [
  { id: "KNE-110", building: "Kane Hall", room: "110", label: "Kane Hall 110" },
  { id: "KNE-120", building: "Kane Hall", room: "120", label: "Kane Hall 120" },
  { id: "KNE-130", building: "Kane Hall", room: "130", label: "Kane Hall 130" },
  { id: "KNE-210", building: "Kane Hall", room: "210", label: "Kane Hall 210" },
  { id: "OUGL-1", building: "Odegaard Library", room: "1st floor", label: "Odegaard Library, 1st floor" },
  { id: "OUGL-2", building: "Odegaard Library", room: "2nd floor", label: "Odegaard Library, 2nd floor" },
  { id: "OUGL-3", building: "Odegaard Library", room: "3rd floor", label: "Odegaard Library, 3rd floor" },
  { id: "SUZ-RR", building: "Suzzallo Library", room: "Reading Room", label: "Suzzallo Reading Room" },
  { id: "ALB-1", building: "Allen Library", room: "1st floor", label: "Allen Library, 1st floor" },
  { id: "RSQ", building: "Red Square", room: "", label: "Red Square (outdoors)" },
  { id: "PCAR-1", building: "PACCAR Hall", room: "1st floor", label: "PACCAR Hall, 1st floor" },
];

export const findLocation = (id) => LOCATIONS.find((l) => l.id === id) || null;
