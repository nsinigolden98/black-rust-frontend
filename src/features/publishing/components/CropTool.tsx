import { useMemo } from 'react';
export type CropRatio = 'free' | 'square' | 'portrait' | 'landscape';
export function CropTool({ ratio, onRatioChange }: { ratio: CropRatio; onRatioChange: (value: CropRatio) => void }) {
 const options = useMemo(() => [{ value: 'free', label: 'Original' }, { value: 'square', label: '1:1' }, { value: 'portrait', label: '4:5' }, { value: 'landscape', label: '16:9' }] as const, []);
 return <label className="black-image-control"><span>Crop ratio</span><select value={ratio} onChange={event => onRatioChange(event.target.value as CropRatio)}>{options.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>;
}
