import { QueryCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// Nothing uses React Query yet, so the shared providers don't load it. Wrap the
// part of the app that needs it in QueryClientProvider with this client.
export const queryClient = new QueryClient({
	queryCache: new QueryCache({
		onError: (error, query) => {
			toast.error(error.message, {
				action: {
					label: "retry",
					onClick: () => {
						query.invalidate();
					},
				},
			});
		},
	}),
});
