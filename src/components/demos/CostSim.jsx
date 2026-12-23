import { useState } from 'react';
import { LiveDemo, LiveSlider } from './LiveDemo.jsx';

const PRICE = { input: 2, output: 10 }; // example dollars per million tokens, as in the Java sample
const CALLS = [100, 300, 1000, 3000, 10_000, 30_000, 100_000, 300_000, 1_000_000];
const n = (x) => x.toLocaleString('en');
const money = (x) => `$${x.toLocaleString('en', x < 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })}`;

function Split({ label, input }) {
  const pc = Math.round(input * 100);
  return (
    <div className="cs-split">
      <span>{label}</span>
      <div role="img" aria-label={`${label}: input ${pc}%, output ${100 - pc}%`}>
        <i style={{ width: `${input * 100}%` }}>{pc >= 15 && `input ${pc}%`}</i>
        <i>{pc <= 85 && `${pc > 65 ? 'out' : 'output'} ${100 - pc}%`}</i>
      </div>
    </div>
  );
}

/** Sliders for one feature, with the bill and where it comes from. */
export function CostSim() {
  const [input, setInput] = useState(6000);
  const [output, setOutput] = useState(500);
  const [steps, setSteps] = useState(1);
  const [size, setSize] = useState(6);
  const inCost = (input * PRICE.input) / 1e6;
  const outCost = (output * PRICE.output) / 1e6;
  const day = (inCost + outCost) * steps * CALLS[size];

  return (
    <LiveDemo label="Cost: change the size and number of calls and see the bill">
      <p className="cs-bill" aria-live="polite">
        <strong>{money(day)}</strong> a day <span>{money(day * 30)} a month</span>
      </p>
      <Split label="Tokens" input={input / (input + output)} />
      <Split label="Money" input={inCost / (inCost + outCost)} />
      <div className="cs-sliders">
        <LiveSlider label="Input per call" min={500} max={50_000} step={500} value={input} show={n(input)} onChange={setInput} />
        <LiveSlider label="Output per call" min={100} max={8000} step={100} value={output} show={n(output)} onChange={setOutput} />
        <LiveSlider label="Calls per request" min={1} max={20} step={1} value={steps} show={n(steps)} onChange={setSteps} />
        <LiveSlider label="Requests per day" min={0} max={CALLS.length - 1} step={1} value={size} show={n(CALLS[size])} onChange={setSize} />
      </div>
      <p className="live-small">Example prices: ${PRICE.input} per million input tokens, ${PRICE.output} per million output. An agent makes several calls for one request.</p>
    </LiveDemo>
  );
}
