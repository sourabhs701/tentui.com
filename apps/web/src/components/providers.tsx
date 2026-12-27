"use client";

import { Toaster } from "@tentui.com/ui/components/sonner";
import { TooltipProvider } from "@tentui.com/ui/components/tooltip";

import "@/lib/openpanel";

import { ThemeProvider } from "./theme-provider";

export default function Providers({ children }: { children: React.ReactNode }) {
	return (
		<ThemeProvider
			attribute="class"
			defaultTheme="system"
			enableSystem
			disableTransitionOnChange
			enableColorScheme
			storageKey="theme"
		>
			<TooltipProvider>{children}</TooltipProvider>
			<Toaster />
		</ThemeProvider>
	);
}
