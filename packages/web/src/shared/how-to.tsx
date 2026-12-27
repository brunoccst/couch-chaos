export function HowToList({ steps }: { steps: readonly string[] }) {
  return (
    <ol class="how-to">
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}
