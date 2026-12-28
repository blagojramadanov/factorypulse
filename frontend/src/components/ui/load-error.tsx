import { Button } from './button';

interface LoadErrorProps {
  text: string;
  onRetry: () => void;
}

// Message after a failed request, with a button to try again
export function LoadError({ text, onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-warn">
      {text}
      <Button onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
