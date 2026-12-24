/** The title row at the top of a demo. */
export function DemoHeader({ title }) {
  return (
    <figcaption className="demo-head">
      <span className="demo-title">{title}</span>
    </figcaption>
  );
}
