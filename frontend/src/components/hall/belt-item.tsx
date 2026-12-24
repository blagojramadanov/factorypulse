interface BeltItemProps {
  stage: number; // how many machines have already worked on it: 0 = raw material
}

// A part on the conveyor belt. It stands on 0 0 and looks different after each machine.
export function BeltItem({ stage }: BeltItemProps) {
  switch (stage) {
    case 0: // raw block
      return (
        <>
          <path className="paint-steel" d="M-15-20h30v20h-30z" />
          <path d="M-15-20h30v5h-30z" fill="#c9d5d7" />
        </>
      );
    case 1: // with the pocket from the mill
      return (
        <>
          <path className="paint-steel" d="M-15-20h8v8h14v-8h8v20h-30z" />
          <path d="M-15-20h8v4h-8zM7-20h8v4H7z" fill="#dfe8e9" />
        </>
      );
    case 2: // turned on the lathe
      return (
        <>
          <path className="paint-steel" d="M-16-16h12v-5h10v5h10v12h-10v4h-10v-4h-12z" />
          <path d="M-16-14h32v3h-32z" fill="#dfe8e9" />
        </>
      );
    case 3: // in its plastic housing
      return (
        <>
          <rect className="paint-teal" x="-16" y="-22" width="32" height="22" rx="5" />
          <rect x="-10" y="-17" width="20" height="8" rx="2" fill="#177f86" />
        </>
      );
    case 4: // with the orange cap from the robot
      return (
        <>
          <rect className="paint-teal" x="-16" y="-22" width="32" height="22" rx="5" />
          <rect className="paint-orange" x="-10" y="-28" width="20" height="13" rx="3" />
          <circle cy="-8" r="3" fill="#eaf4f4" />
        </>
      );
    default: // packed in a box, also after any further machine
      return (
        <>
          <path d="M-18-28h36v28h-36z" fill="#d9a566" />
          <path d="M-18-28h36v6h-36z" fill="#c18b49" />
          <path d="M-4-28h8v14h-8z" fill="#f0d3a4" />
        </>
      );
  }
}
