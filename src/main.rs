mod adapters;
mod aggregate;
mod cli;
mod config;
mod model;
mod pricing;

use clap::Parser;
use cli::Cli;

fn main() {
    let _cli = Cli::parse();
}
