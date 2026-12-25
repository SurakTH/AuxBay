import React, { useState } from 'react';
import { sendToHost } from '../../../bridge/hostBridge';

export const CalculatorModule: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [prevVal, setPrevVal] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);
  const [copied, setCopied] = useState(false);

  const inputDigit = (d: string) => {
    if (fresh || display === '0' || display === 'Error') {
      setDisplay(d === '.' ? '0.' : d);
      setFresh(false);
    } else {
      if (d === '.' && display.includes('.')) return;
      setDisplay(display + d);
    }
  };

  const compute = (a: number, b: number, oper: string): number => {
    switch (oper) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? NaN : a / b;
      default: return b;
    }
  };

  const handleOp = (nextOp: string) => {
    const cur = parseFloat(display);
    if (Number.isNaN(cur)) return;
    if (prevVal !== null && op && !fresh) {
      const res = compute(prevVal, cur, op);
      setPrevVal(Number.isFinite(res) ? res : null);
      setDisplay(Number.isFinite(res) ? String(Number(res.toPrecision(12))) : 'Error');
    } else {
      setPrevVal(cur);
    }
    setOp(nextOp);
    setFresh(true);
  };

  const handleEq = () => {
    if (prevVal === null || !op) return;
    const cur = parseFloat(display);
    const res = compute(prevVal, cur, op);
    setDisplay(Number.isFinite(res) ? String(Number(res.toPrecision(12))) : 'Error');
    setPrevVal(null);
    setOp(null);
    setFresh(true);
  };

  const handleClear = () => {
    setDisplay('0');
    setPrevVal(null);
    setOp(null);
    setFresh(true);
  };

  const handleBackspace = () => {
    if (fresh || display.length <= 1 || display === 'Error') {
      setDisplay('0');
      setFresh(true);
    } else {
      setDisplay(display.slice(0, -1));
    }
  };

  const handlePercent = () => {
    const cur = parseFloat(display);
    if (Number.isFinite(cur)) {
      setDisplay(String(Number((cur / 100).toPrecision(12))));
      setFresh(true);
    }
  };

  const handleCopy = () => {
    sendToHost('clipboard:copy', { text: display });
    setCopied(true);
    window.setTimeout(() => setCopied(false), 900);
  };

  return (
    <div className="calc-shell">
      <div className="oled-well calc-screen">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="silkscreen">
            <span className="led-pip on" />
            <span>ET66 //</span>
            <strong>{prevVal !== null && op ? `${prevVal} ${op}` : 'READY'}</strong>
          </span>
          <button type="button" className="bezel-chip" style={{ height: 22 }} onClick={handleCopy}>
            {copied ? 'COPIED' : 'COPY'}
          </button>
        </div>
        <div className="calc-digits mono">{display}</div>
      </div>

      <div className="calc-pad">
        <button type="button" className="keycap" onClick={handleClear}>AC</button>
        <button type="button" className="keycap" onClick={handleBackspace}>⌫</button>
        <button type="button" className="keycap" onClick={handlePercent}>%</button>
        <button type="button" className={`keycap${op === '/' ? ' active' : ''}`} onClick={() => handleOp('/')}>÷</button>

        {['7', '8', '9'].map((d) => <button key={d} type="button" className="keycap" onClick={() => inputDigit(d)}>{d}</button>)}
        <button type="button" className={`keycap${op === '*' ? ' active' : ''}`} onClick={() => handleOp('*')}>×</button>

        {['4', '5', '6'].map((d) => <button key={d} type="button" className="keycap" onClick={() => inputDigit(d)}>{d}</button>)}
        <button type="button" className={`keycap${op === '-' ? ' active' : ''}`} onClick={() => handleOp('-')}>−</button>

        {['1', '2', '3'].map((d) => <button key={d} type="button" className="keycap" onClick={() => inputDigit(d)}>{d}</button>)}
        <button type="button" className={`keycap${op === '+' ? ' active' : ''}`} onClick={() => handleOp('+')}>+</button>

        <button type="button" className="keycap" style={{ gridColumn: 'span 2' }} onClick={() => inputDigit('0')}>0</button>
        <button type="button" className="keycap" onClick={() => inputDigit('.')}>.</button>
        <button type="button" className="keycap active" style={{ background: 'var(--accent)', color: '#050607', fontWeight: 700 }} onClick={handleEq}>=</button>
      </div>
    </div>
  );
};
