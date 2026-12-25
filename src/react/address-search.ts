import { createElement, useEffect, useRef, type ReactElement } from 'react';
import { createSearchBox, type SearchBoxOptions } from '../ui/search-box.js';
import { useAddressSearch, type AddressSearchOptions } from './use-address-search.js';

export interface AddressSearchProps extends AddressSearchOptions, Pick<SearchBoxOptions, 'locate' | 'text'> {
  /** Shows the box here instead of in a corner of the map. */
  inline?: boolean;
  className?: string;
}

export function AddressSearch({ inline, className, locate, text, ...options }: AddressSearchProps): ReactElement | null {
  const { search } = useAddressSearch(options);
  const container = useRef<HTMLDivElement>(null);
  const latestText = useRef(text);
  const isInline = inline || !options.map;

  useEffect(() => {
    const box = createSearchBox(search, {
      ...(isInline && { container: container.current! }),
      ...(locate && { locate }),
      ...(latestText.current && { text: latestText.current }),
    });
    return () => box.destroy();
  }, [search, isInline, locate]);

  return isInline ? createElement('div', { ref: container, className }) : null;
}
