using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OrderApi.Data.Migrations
{
    /// <inheritdoc />
    public partial class NeutralRefundNote : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Orders cancelled earlier show the same words as new ones.
            migrationBuilder.Sql(
                """UPDATE "OrderEvents" SET "Note" = replace("Note", 'Demo payment refunded', 'Payment refunded') WHERE "Note" LIKE '%Demo payment refunded'""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // The old wording is not needed again.
        }
    }
}
