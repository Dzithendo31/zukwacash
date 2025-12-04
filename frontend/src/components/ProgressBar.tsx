interface ProgressBarProps {
  percentage: number;
  color?: string;
}

export default function ProgressBar({ percentage, color }: ProgressBarProps) {
  const cappedPercentage = Math.min(percentage, 100);
  
  let barColor = color || 'bg-primary-500';
  if (!color) {
    if (percentage >= 100) {
      barColor = 'bg-red-500';
    } else if (percentage >= 80) {
      barColor = 'bg-yellow-500';
    } else {
      barColor = 'bg-green-500';
    }
  }

  return (
    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
      <div
        className={`h-full ${barColor} transition-all duration-300`}
        style={{ width: `${cappedPercentage}%` }}
      />
    </div>
  );
}
