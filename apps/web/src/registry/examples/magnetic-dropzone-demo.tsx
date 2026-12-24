"use client";

import { FileTextIcon, PaperclipIcon, XIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import {
	MagneticDropzone,
	MagneticDropzoneBrowse,
	MagneticDropzoneItem,
	MagneticDropzoneTarget,
} from "@/registry/components/magnetic-dropzone/magnetic-dropzone";

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex w-full flex-col gap-4">
			<p className="font-medium text-muted-foreground text-xs">{title}</p>
			{children}
		</section>
	);
}

interface Attachment {
	id: number;
	name: string;
	size: number;
}

function Receipts() {
	const [files, setFiles] = useState<Attachment[]>([]);

	return (
		<MagneticDropzone range={160} stretch={28}>
			<MagneticDropzoneTarget
				id="receipts"
				label="Receipts"
				accept="image/*,application/pdf"
				multiple
				onFiles={(added) =>
					setFiles((now) => {
						const next = Math.max(0, ...now.map((file) => file.id)) + 1;
						return [
							...now,
							...added.map(({ name, size }, i) => ({
								id: next + i,
								name,
								size,
							})),
						];
					})
				}
				className="flex min-h-36 flex-col justify-center [--dropzone-accent:var(--color-blue-600)] dark:[--dropzone-accent:var(--color-blue-400)]"
			>
				<div className="flex h-full flex-col items-center justify-center gap-3 px-2 py-3 text-center">
					<div className="text-sm">
						<p>
							Drop receipts here or{" "}
							<MagneticDropzoneBrowse>choose files</MagneticDropzoneBrowse>
						</p>
						<p className="mt-1 text-muted-foreground text-xs">Images or PDF</p>
					</div>
					{files.length > 0 && (
						<ul className="grid w-full gap-1.5">
							{files.map((file) => (
								<li
									key={file.id}
									className="flex h-9 items-center gap-2 rounded-lg border bg-card ps-2.5 pe-1 text-left text-[13px]"
								>
									<PaperclipIcon
										aria-hidden
										className="size-3.5 shrink-0 text-muted-foreground"
									/>
									<span className="min-w-0 flex-1 truncate">{file.name}</span>
									<span className="text-muted-foreground text-xs tabular-nums">
										{Math.max(Math.round(file.size / 1024), 1)} KB
									</span>
									<button
										type="button"
										aria-label={`Remove ${file.name}`}
										onClick={() =>
											setFiles((now) => now.filter(({ id }) => id !== file.id))
										}
										className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid"
									>
										<XIcon aria-hidden className="size-3.5" />
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</MagneticDropzoneTarget>
		</MagneticDropzone>
	);
}

const people = [
	{ id: "ines", name: "Inês", initials: "IM" },
	{ id: "tomas", name: "Tomás", initials: "TR" },
	{ id: "yuki", name: "Yuki", initials: "YS" },
	{ id: "noor", name: "Noor", initials: "NA" },
];

function ShareContract() {
	const [sent, setSent] = useState<string[]>([]);

	return (
		<MagneticDropzone
			range={110}
			stretch={22}
			onItemDrop={({ targetId }) =>
				setSent((now) => (now.includes(targetId) ? now : [...now, targetId]))
			}
			className="flex flex-col items-center gap-12"
		>
			<div className="flex w-full justify-between">
				{people.map(({ id, name, initials }) => {
					const done = sent.includes(id);
					return (
						<div key={id} className="flex flex-col items-center gap-2">
							<MagneticDropzoneTarget
								id={id}
								label={name}
								className="size-16 rounded-full p-0 sm:size-[4.5rem]"
							>
								<span
									aria-hidden
									className="flex h-full items-center justify-center font-medium text-sm"
								>
									{initials}
								</span>
							</MagneticDropzoneTarget>
							<p className="text-center text-xs leading-4">
								{name}
								<span className="block text-muted-foreground">
									{done ? "Sent" : "Not sent"}
								</span>
							</p>
						</div>
					);
				})}
			</div>
			<MagneticDropzoneItem
				id="lease"
				label="Lease.pdf"
				className="flex h-11 items-center gap-2 rounded-xl px-3.5 font-medium text-sm"
			>
				<FileTextIcon aria-hidden className="size-4 text-muted-foreground" />
				Lease.pdf
			</MagneticDropzoneItem>
		</MagneticDropzone>
	);
}

function MagneticDropzoneDemo() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-12 py-6">
			<Section title="Files from your desktop">
				<Receipts />
			</Section>
			<Section title="Round targets, same item to several people">
				<ShareContract />
			</Section>
		</div>
	);
}

export default MagneticDropzoneDemo;
