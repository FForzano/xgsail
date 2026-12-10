/** Trailing "›" cell of a clickable `sf-table` row. */
export function ChevronCell() {
  return (
    <td className="sf-table__chevron" aria-hidden>
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path
          d="M5 2.5 11.5 8 5 13.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </td>
  );
}
