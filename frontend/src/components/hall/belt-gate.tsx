// Gate over the conveyor belt, in front of a machine. Its three small lamps show the same state
// as the signal tower: the class of the machine around it decides which one is on.
export function BeltGate() {
  return (
    <>
      <rect className="paint-dark" width="84" height="70" rx="8" />
      <rect width="84" height="13" rx="6" fill="#28525e" />
      <rect className="lamp-green" x="12" y="5" width="18" height="4" rx="2" />
      <rect className="lamp-yellow" x="33" y="5" width="18" height="4" rx="2" />
      <rect className="lamp-red" x="54" y="5" width="18" height="4" rx="2" />
      {/* Curtain of plastic strips, it hides the parts behind it */}
      <path d="M10 24h64v46H10z" fill="#0f2f38" />
      <path
        d="M18 24v46M26 24v46M34 24v46M42 24v46M50 24v46M58 24v46M66 24v46"
        stroke="#28525e"
        strokeWidth="5"
      />
    </>
  );
}
