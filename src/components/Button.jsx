const variants = {
  primary: 'bg-brand text-white hover:bg-brand-hover',
  secondary: 'bg-layer-2 text-white hover:bg-[#4c4c4c]',
  ghost: 'bg-transparent text-white hover:bg-layer-2',
};

export default function Button({ variant = 'primary', icon, children, className = '', as: Tag = 'button', ...props }) {
  return (
    <Tag
      className={`inline-flex items-center justify-between gap-6 px-4 py-2.5 text-sm font-normal transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-white ${variants[variant]} ${className}`}
      {...props}
    >
      <span>{children}</span>
      {icon}
    </Tag>
  );
}
