import { Scissors } from 'lucide-react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  className?: string;
}

export function BrandLogo({ size = 'md', showIcon = true, className = '' }: BrandLogoProps) {
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-3xl',
  };

  const iconSizes = {
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-7 w-7',
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {showIcon && (
        <Scissors className={`${iconSizes[size]} text-indigo-600`} />
      )}
      <span className={`font-bold ${sizeClasses[size]} tracking-tight`}>
        <span className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">
          MeshSoft
        </span>
        <span className="text-gray-900 ml-1">Cut</span>
      </span>
    </div>
  );
}

