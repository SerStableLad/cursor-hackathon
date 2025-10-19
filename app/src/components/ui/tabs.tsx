import React from 'react';
import { cx } from '@/lib/cx';

export interface TabsProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
}

export interface TabProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

const TabsContext = React.createContext<{
  value: string;
  setValue: (v: string) => void;
  register: (v: string, ref: HTMLButtonElement | null) => void;
  order: string[];
}>({ value: '', setValue: () => {}, register: () => {}, order: [] });

export function Tabs({ value, defaultValue, onValueChange, children }: TabsProps) {
  const [internal, setInternal] = React.useState(defaultValue || '');
  const controlled = value !== undefined;
  let current = internal;
  if (value !== undefined) current = value;
  const buttonRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [order, setOrder] = React.useState<string[]>([]);

  const setValue = (v: string) => {
    if (!controlled) setInternal(v);
    onValueChange?.(v);
  };

  const register = (v: string, ref: HTMLButtonElement | null) => {
    buttonRefs.current[v] = ref;
    setOrder((prev) => (prev.includes(v) ? prev : [...prev, v]));
  };

  return (
    <TabsContext.Provider value={{ value: current, setValue, register, order }}>
      <div>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div role="tablist" className={cx('tabs-sage-list', className)} {...props} />;
}

export const TabsTrigger = React.forwardRef<HTMLButtonElement, TabProps>(
  ({ value, className = '', onClick, onKeyDown, ...rest }, ref) => {
    const { value: current, setValue, register, order } = React.useContext(TabsContext);
    const isSelected = current === value;
    return (
      <button
        ref={(node) => {
          register(value, node);
          if (typeof ref === 'function') ref(node);
          else if (ref) (ref as any).current = node;
        }}
        role="tab"
        aria-selected={isSelected}
        tabIndex={isSelected ? 0 : -1}
        className={cx('tabs-sage-trigger', className)}
        onClick={(e) => {
          setValue(value);
          onClick?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const idx = order.indexOf(value);
            const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % order.length : (idx - 1 + order.length) % order.length;
            const next = order[nextIdx];
            setValue(next);
          }
          onKeyDown?.(e);
        }}
        {...rest}
      />
    );
  }
);
TabsTrigger.displayName = 'TabsTrigger';

export function TabsContent({ value, className = '', lazy = true, ...props }: React.HTMLAttributes<HTMLDivElement> & { value: string; lazy?: boolean }) {
  const { value: current } = React.useContext(TabsContext);
  const hidden = current !== value;
  if (hidden && lazy) return null;
  return (
    <div
      role="tabpanel"
      hidden={hidden}
      aria-labelledby={`tab-${value}`}
      className={cx('tabs-sage-panel', className)}
      {...props}
    />
  );
}

export const TabsCompound = Object.assign(Tabs, { List: TabsList, Trigger: TabsTrigger, Content: TabsContent });
export default TabsCompound;
