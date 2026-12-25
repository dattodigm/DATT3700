import type { Metadata } from "next";
import { Home } from "@/components/home/home";
import "./home.css";

export const metadata: Metadata = {
  title: "The Garden's Response",
  description:
    "An interactive installation of mechanical flowers that read your expression. Explore a live 3D twin, footage from the YES!! Year End Showcase, and how it was built.",
  openGraph: { title: "The Garden's Response", images: ["/media/film.jpg"], type: "website" },
};

export default function Page() {
  return <Home />;
}
