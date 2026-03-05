import { DollarSign, TrendingDown, TrendingUp } from "lucide-react";

interface BudgetDisplayProps {
  budget: number;
  budgetSpent: number;
}

export function BudgetDisplay({ budget, budgetSpent }: BudgetDisplayProps) {
  const remaining = budget - budgetSpent;
  const percentSpent = budget > 0 ? (budgetSpent / budget) * 100 : 0;

  const formatCents = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  return (
    <div className="space-y-2" data-testid="budget-display">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Budget</span>
        <span className="font-medium">{formatCents(budget)}</span>
      </div>
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            percentSpent > 80 ? "bg-red-500" : percentSpent > 50 ? "bg-yellow-500" : "bg-green-500"
          }`}
          style={{ width: `${Math.min(percentSpent, 100)}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <TrendingDown className="h-3 w-3" />
          Spent: {formatCents(budgetSpent)}
        </span>
        <span className="flex items-center gap-1">
          <TrendingUp className="h-3 w-3" />
          Remaining: {formatCents(remaining)}
        </span>
      </div>
    </div>
  );
}
