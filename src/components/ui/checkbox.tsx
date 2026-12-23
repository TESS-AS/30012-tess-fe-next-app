"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check, Minus } from "lucide-react";

const Checkbox = React.forwardRef<
	React.ElementRef<typeof CheckboxPrimitive.Root>,
	React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, checked, ...props }, ref) => (
	<CheckboxPrimitive.Root
		ref={ref}
		checked={checked}
		className={cn(
			"peer focus-visible:ring-ring data-[state=checked]:text-primary-foreground data-[state=indeterminate]:text-primary-foreground h-4 w-4 shrink-0 cursor-pointer rounded-[2px] border border-[#767676] bg-[#F8F9F8] focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-none data-[state=checked]:bg-[#009640] data-[state=indeterminate]:border-none data-[state=indeterminate]:bg-[#009640]",
			className,
		)}
		{...props}>
		<CheckboxPrimitive.Indicator
			className={cn("flex items-center justify-center text-current")}>
			{checked === "indeterminate" ? (
				<Minus className="h-3 w-3 text-white" />
			) : (
				<Check className="h-3 w-3 text-white" />
			)}
		</CheckboxPrimitive.Indicator>
	</CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
