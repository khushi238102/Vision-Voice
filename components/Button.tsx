import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  fullWidth?: boolean;
  icon?: React.ReactNode;
  label: string;
}

export const Button: React.FC<ButtonProps> = ({ 
  variant = 'primary', 
  fullWidth = false, 
  icon, 
  label, 
  className = '',
  ...props 
}) => {
  const baseStyles = "relative flex items-center justify-center gap-3 px-6 py-4 rounded-2xl font-bold text-lg md:text-xl transition-transform active:scale-95 focus:ring-4 focus:ring-offset-2 focus:ring-offset-black";
  
  const variants = {
    primary: "bg-vision-yellow text-vision-black hover:bg-yellow-400 focus:ring-yellow-500",
    secondary: "bg-gray-800 text-vision-white border-2 border-gray-600 hover:bg-gray-700 focus:ring-gray-500",
    danger: "bg-red-600 text-white hover:bg-red-700 focus:ring-red-500",
    ghost: "bg-transparent text-vision-white hover:bg-white/10"
  };

  const widthStyle = fullWidth ? "w-full" : "";

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${widthStyle} ${className}`}
      aria-label={label}
      {...props}
    >
      {icon && <span className="text-2xl">{icon}</span>}
      <span>{label}</span>
    </button>
  );
};